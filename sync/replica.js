'use strict';
/**
 * Replication layer for the NeDB stores.
 *
 * - Every document carries _gid (identity across devices), _ts (time of the
 *   edit, last-writer-wins), _origin (device that made the edit) and _seq
 *   (local change counter used as the sync cursor).
 * - Deletes leave tombstones so they propagate.
 * - Stock quantity is NOT last-writer-wins. Every change to it is recorded as
 *   a signed movement in a ledger and movements are exchanged, so two counters
 *   selling the same drug at the same time still add up correctly.
 */
const hlc = require('./hlc');

const COLLS = ['inventory', 'categories', 'customers', 'transactions', 'users', 'settings'];
const ORDER = ['categories', 'users', 'customers', 'inventory', 'settings', 'transactions'];
const REFS = {
  inventory: [{ p: 'category', c: 'categories' }],
  transactions: [
    { p: 'customer.id', c: 'customers' },
    { p: 'user_id', c: 'users' },
    { p: 'items[].id', c: 'inventory' },
  ],
};
const META = ['_id', '_gid', '_ts', '_seq', '_origin', '_src'];
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const rand = () => Math.random().toString(36).slice(2, 8);

function walk(doc, path, fn) {
  const parts = path.split('.');
  (function rec(obj, i) {
    if (obj == null || typeof obj !== 'object') return;
    let part = parts[i];
    const isArr = part.endsWith('[]');
    if (isArr) part = part.slice(0, -2);
    const last = i === parts.length - 1;
    if (isArr) {
      const arr = obj[part];
      if (Array.isArray(arr)) arr.forEach((el) => { if (!last) rec(el, i + 1); });
      return;
    }
    if (last) {
      const v = obj[part];
      if (v !== undefined && v !== null && v !== '' && v !== 0 && v !== '0') obj[part] = fn(v);
      return;
    }
    rec(obj[part], i + 1);
  })(doc, 0);
}

let ctx = null; // { stores, raw, origin, listeners, suppressTombstones }

function makeGid(coll, id) {
  if (coll === 'settings' || (coll === 'users' && num(id) === 1)) return coll + ':' + id;
  return ctx.origin + ':' + coll + ':' + (id === undefined ? rand() : id);
}
const gidTail = (g) => { const m = /:([^:]+)$/.exec(String(g)); return m ? (isNaN(m[1]) ? m[1] : Number(m[1])) : g; };

function notify() { for (const f of ctx.listeners) { try { f(); } catch (_) {} } }

async function recordMove(prod, delta, kind) {
  if (!delta || !prod || !prod._gid) return;
  const t = hlc.now();
  await ctx.stores.stockmoves.insertAsync({
    _id: 'm' + ctx.origin + '-' + t + '-' + rand(), pg: prod._gid, d: delta, t, o: ctx.origin,
    a: true, k: kind, _seq: t, _src: null,
  });
}

function wrap(coll) {
  const st = ctx.stores[coll];
  const raw = {
    insert: st.insertAsync.bind(st), update: st.updateAsync.bind(st), remove: st.removeAsync.bind(st),
    find: (q, p) => st.findAsync(q, p), findOne: (q) => st.findOneAsync(q),
  };
  ctx.raw[coll] = raw;
  const isInv = coll === 'inventory';

  st.insertAsync = async function (docOrDocs) {
    const docs = Array.isArray(docOrDocs) ? docOrDocs : [docOrDocs];
    const t = hlc.now();
    for (const d of docs) {
      d._gid = d._gid || makeGid(coll, d._id);
      d._origin = d._origin || ctx.origin; d._ts = t; d._seq = t; d._src = null;
      if (isInv) d.quantity = num(d.quantity);
    }
    const res = await raw.insert(docOrDocs);
    if (isInv) for (const d of [].concat(res)) await recordMove(d, num(d.quantity), 'open');
    notify();
    return res;
  };

  st.updateAsync = async function (query, upd, options) {
    options = options || {};
    const olds = await raw.find(query);
    const t = hlc.now();
    const hasOps = Object.keys(upd).some((k) => k[0] === '$');
    let u;
    if (hasOps) {
      u = Object.assign({}, upd);
      u.$set = Object.assign({}, upd.$set, { _ts: t, _seq: t, _src: null });
    } else {
      const old = olds[0];
      u = Object.assign({}, upd, {
        _gid: (old && old._gid) || makeGid(coll, upd._id !== undefined ? upd._id : old && old._id),
        _origin: (old && old._origin) || ctx.origin, _ts: t, _seq: t, _src: null,
      });
      if (isInv) u.quantity = num(u.quantity);
    }
    const res = await raw.update(query, u, options);
    if (isInv) {
      if (olds.length) {
        for (const old of olds) {
          const nw = await raw.findOne({ _id: old._id });
          if (nw) await recordMove(nw, num(nw.quantity) - num(old.quantity), 'edit');
        }
      } else if (res && res.upsert) {
        for (const d of [].concat(res.affectedDocuments || [])) await recordMove(d, num(d.quantity), 'open');
      }
    }
    notify();
    return res;
  };

  st.removeAsync = async function (query, options) {
    const docs = await raw.find(query);
    const n = await raw.remove(query, options || {});
    if (!ctx.suppressTombstones) {
      const t = hlc.now();
      for (const d of docs) {
        if (!d._gid) continue;
        await ctx.stores.tombstones.updateAsync({ _id: d._gid },
          { _id: d._gid, c: coll, t, o: ctx.origin, _seq: t, _src: null }, { upsert: true });
      }
    }
    notify();
    return n;
  };
}

/** Attach the replication layer. Returns a promise that resolves when legacy data is migrated. */
function attach(stores, origin) {
  if (ctx && ctx.stores === stores) return ctx.ready;
  ctx = { stores, raw: {}, origin, listeners: [], suppressTombstones: false, lock: Promise.resolve() };
  for (const c of COLLS) {
    stores[c].ensureIndex({ fieldName: '_seq' });
    stores[c].ensureIndex({ fieldName: '_gid', sparse: true });
    wrap(c);
  }
  for (const c of ['stockmoves', 'tombstones']) stores[c].ensureIndex({ fieldName: '_seq' });
  stores.stockmoves.ensureIndex({ fieldName: 'pg' });
  ctx.ready = migrate().then(async()=>{for(const m of await stores.stockmoves.findAsync({a:false}))await applyMove(m);await reconcile();});
  return ctx.ready;
}

async function migrate() {
  const { stores, raw } = ctx;
  let max = 0;
  for (const c of COLLS.concat(['stockmoves', 'tombstones'])) {
    const top = await stores[c].findAsync({}).sort({ _seq: -1 }).limit(1);
    if (top[0] && top[0]._seq > max) max = top[0]._seq;
  }
  hlc.observe(max);
  for (const c of COLLS) {
    const legacy = await raw[c].find({ _gid: { $exists: false } });
    for (const d of legacy) {
      const t = hlc.now();
      const set = { _gid: makeGid(c, d._id), _origin: ctx.origin, _ts: 1, _seq: t, _src: null };
      if (c === 'inventory') set.quantity = num(d.quantity);
      await raw[c].update({ _id: d._id }, { $set: set }, {});
    }
  }
  const strQty = await raw.inventory.find({});
  for (const d of strQty) if (typeof d.quantity !== 'number') await raw.inventory.update({ _id: d._id }, { $set: { quantity: num(d.quantity) } }, {});
}

/** Make the ledger agree with stored quantities (legacy data, manual edits). */
async function reconcile() {
  const { stores, raw } = ctx;
  const moves = await stores.stockmoves.findAsync({ a: true });
  const sums = new Map();
  for (const m of moves) sums.set(m.pg, (sums.get(m.pg) || 0) + m.d);
  for (const p of await raw.inventory.find({})) {
    const diff = num(p.quantity) - (sums.get(p._gid) || 0);
    if (diff) await recordMove(p, diff, 'adjust');
  }
}

/* ---------- references (local ids <-> global ids) ---------- */
async function idMaps(colls) {
  const maps = {};
  for (const c of colls) {
    const m = new Map();
    for (const d of await ctx.raw[c].find({}, { _id: 1, _gid: 1 })) m.set(String(d._id), d._gid);
    maps[c] = m;
  }
  return maps;
}
async function gidMaps(colls) {
  const maps = {};
  for (const c of colls) {
    const m = new Map();
    for (const d of await ctx.raw[c].find({}, { _id: 1, _gid: 1 })) m.set(d._gid, d._id);
    maps[c] = m;
  }
  return maps;
}
const refColls = (c) => (REFS[c] || []).map((r) => r.c);

/* ---------- export ---------- */
async function exportSince(since, limit, policy, peerId) {
  const { stores } = ctx;
  const items = [];
  for (const c of COLLS) {
    if (!policy[c]) continue;
    const docs = await stores[c].findAsync({ _seq: { $gt: since } }).sort({ _seq: 1 }).limit(limit);
    for (const d of docs) items.push({ seq: d._seq, skip: d._src === peerId, kind: 'doc', c, d });
  }
  const tombs = await stores.tombstones.findAsync({ _seq: { $gt: since } }).sort({ _seq: 1 }).limit(limit);
  for (const d of tombs) if (policy[d.c]) items.push({ seq: d._seq, skip: d._src === peerId, kind: 'del', d });
  if (policy.inventory) {
    const mv = await stores.stockmoves.findAsync({ _seq: { $gt: since },a:true }).sort({ _seq: 1 }).limit(limit);
    for (const d of mv) items.push({ seq: d._seq, skip: d._src === peerId, kind: 'mv', d });
  }
  items.sort((a, b) => a.seq - b.seq);
  const more = items.length > limit;
  const page = items.slice(0, limit);
  const next = page.length ? page[page.length - 1].seq : since;
  const need = new Set();
  page.forEach((it) => { if (it.kind === 'doc' && !it.skip) refColls(it.c).forEach((x) => need.add(x)); });
  const maps = await idMaps([...need]);
  const records = [];
  for (const it of page) {
    if (it.skip) continue;
    const d = it.d;
    if (it.kind === 'del') records.push({ k: 'del', c: d.c, g: d._id, t: d.t, o: d.o });
    else if (it.kind === 'mv') records.push({ k: 'mv', id: d._id, pg: d.pg, d: d.d, t: d.t, o: d.o });
    else {
      const doc = JSON.parse(JSON.stringify(d));
      META.forEach((k) => delete doc[k]);
      if (it.c === 'inventory') {delete doc.quantity;delete doc._localAppliedMoves;}
      for (const r of REFS[it.c] || []) {
        const m = maps[r.c];
        walk(doc, r.p, (v) => m.get(String(v)) || 'x:' + r.c + ':' + v);
      }
      records.push({ k: 'doc', c: it.c, g: d._gid, t: d._ts, o: d._origin, i: d._id, doc });
    }
  }
  return { records, next, more };
}

/* ---------- import ---------- */
function withLock(fn) {
  const run = ctx.lock.then(fn, fn);
  ctx.lock = run.catch(() => {});
  return run;
}

async function applyMove(move) {
  const prod = await ctx.raw.inventory.findOne({ _gid: move.pg });
  if (!prod) return false;
  // The quantity and idempotency marker share one atomic NeDB document write.
  if (!(prod._localAppliedMoves || []).includes(move._id)) {
    await ctx.raw.inventory.update({_id:prod._id},{$inc:{quantity:move.d},$addToSet:{_localAppliedMoves:move._id}},{});
  }
  await ctx.stores.stockmoves.updateAsync({_id:move._id},{$set:{a:true,_seq:hlc.now()}},{});
  await ctx.raw.inventory.update({_id:prod._id},{$pull:{_localAppliedMoves:move._id}},{});
  return true;
}
async function checkoutMovement(id,delta,token) {
  if(!ctx)throw new Error('Replication storage not initialized');
  return withLock(async()=>{
    const prod=await ctx.raw.inventory.findOne({_id:{$in:[String(id),Number(id)]}});
    if(!prod)throw new Error('Product missing while recovering checkout');
    const key='sale-'+require('crypto').createHash('sha256').update(ctx.origin+'|'+token+'|'+prod._gid).digest('hex');
    let m=await ctx.stores.stockmoves.findOneAsync({_id:key});
    if(!m){
      const t=hlc.now();m={_id:key,pg:prod._gid,d:delta,t,o:ctx.origin,a:false,k:'checkout',_seq:t,_src:null};
      await ctx.stores.stockmoves.insertAsync(m);
    }
    if(m.d!==delta)throw new Error('Checkout stock movement conflict');
    if(!m.a&&!await applyMove(m))throw new Error('Unable to apply checkout stock movement');
    notify();
  });
}
async function applyPending(gid) {
  const pend = await ctx.stores.stockmoves.findAsync({ pg: gid, a: false });
  for (const m of pend) await applyMove(m);
}

async function importRecords(records, peerId, policy) {
  const { stores, raw } = ctx;
  const res = { applied: 0, skipped: 0, errors: 0, files: [] };
  const rank = (r) => (r.k === 'doc' ? ORDER.indexOf(r.c) : r.k === 'del' ? 10 : 11);
  const sorted = records.slice().sort((a, b) => rank(a) - rank(b));
  const need = new Set();
  sorted.forEach((r) => { if (r.k === 'doc') refColls(r.c).forEach((x) => need.add(x)); });
  let gmaps = await gidMaps([...need]);
  let dirty = false;
  for (const r of sorted) {
    try {
      hlc.observe(r.t);
      let out = 'skip';
      if (r.k === 'mv') {
        if (!policy.inventory) continue;
        if (!(await stores.stockmoves.findOneAsync({ _id: r.id }))) {
          const mv = { _id: r.id, pg: r.pg, d: num(r.d), t: r.t, o: r.o, a: false, _seq: hlc.now(), _src: peerId };
          await stores.stockmoves.insertAsync(mv);
          await withLock(() => applyMove(mv));
          out = 'ok';
        }
      } else if (!policy[r.c]) {
        continue;
      } else if (r.k === 'del') {
        const local = await raw[r.c].findOne({ _gid: r.g });
        const tomb = await stores.tombstones.findOneAsync({ _id: r.g });
        if ((!local || local._ts <= r.t) && !(tomb && tomb.t >= r.t)) {
          if (local) { await raw[r.c].remove({ _id: local._id }, {}); dirty = true; }
          await stores.tombstones.updateAsync({ _id: r.g }, { _id: r.g, c: r.c, t: r.t, o: r.o, _seq: hlc.now(), _src: peerId }, { upsert: true });
          out = 'ok';
        }
      } else {
        const tomb = await stores.tombstones.findOneAsync({ _id: r.g });
        if (tomb && tomb.t >= r.t) { res.skipped++; continue; }
        if (dirty) { gmaps = await gidMaps([...need]); dirty = false; }
        const doc = JSON.parse(JSON.stringify(r.doc || {}));
        for (const ref of REFS[r.c] || []) {
          const m = gmaps[ref.c];
          walk(doc, ref.p, (v) => (m && m.has(v) ? m.get(v) : String(v).startsWith('x:') ? gidTail(v) : gidTail(v)));
        }
        const local = await raw[r.c].findOne({ _gid: r.g });
        const meta = { _gid: r.g, _origin: r.o, _ts: r.t, _seq: hlc.now(), _src: peerId };
        if (local) {
          if (r.t > local._ts || (r.t === local._ts && r.o > local._origin)) {
            const upd = Object.assign(doc, meta);
            if (r.c === 'inventory') {upd.quantity = num(local.quantity);upd._localAppliedMoves=local._localAppliedMoves||[];}
            await raw[r.c].update({ _id: local._id }, upd, {});
            out = 'ok';
          }
        } else {
          if (tomb) await stores.tombstones.removeAsync({ _id: r.g });
          const nd = Object.assign(doc, meta);
          let id = r.i;
          if (id !== undefined) {
            while (await raw[r.c].findOne({ _id: id })) id = typeof id === 'number' ? id + 1 : id + '_';
            nd._id = id;
          }
          if (r.c === 'inventory') {nd.quantity = 0;delete nd._localAppliedMoves;}
          await raw[r.c].insert(nd);
          dirty = true;
          out = 'ok';
        }
        if (out === 'ok' && r.c === 'inventory') {
          await withLock(() => applyPending(r.g));
          if (doc.img) res.files.push(doc.img);
        }
      }
      if (out === 'ok') res.applied++; else res.skipped++;
    } catch (e) {
      res.errors++;
      res.lastError = e.message;
    }
  }
  if (res.applied) notify();
  return res;
}

function onChange(fn) { ctx.listeners.push(fn); }
function setSuppress(v) { if (ctx) ctx.suppressTombstones = !!v; }
function getCtx() { return ctx; }

module.exports = { checkoutMovement, attach, exportSince:(...args)=>require('../api/common').locked(()=>exportSince(...args)), importRecords:(...args)=>require('../api/common').locked(()=>importRecords(...args)), reconcile, onChange, setSuppress, getCtx, COLLS };
