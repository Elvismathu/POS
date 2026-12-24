'use strict';
/**
 * POS Link: lets two or more copies of the app keep their data in step over a
 * LAN, an ethernet cable, or the internet. Each copy keeps working on its own
 * database; changes are exchanged in the background over an encrypted channel.
 */
const http = require('http');
const dgram = require('dgram');
const os = require('os');
const fs = require('fs');
const path = require('path');
const cry = require('./crypto');
const hlc = require('./hlc');
const replica = require('./replica');
const context = require('./context');

const LIMIT = 400;
const OVERLAP = 2500;
const INTERVAL = 5000;
const DISCOVERY_PORT = 47322;
const MAX_BODY = 16 * 1024 * 1024;
const SKEW = 10 * 60 * 1000;
const INVITE_TTL = 24 * 3600 * 1000;
const COLLS = replica.COLLS;

let S, save, rt;
rt = { server: null, port: null, udp: null, found: new Map(), seen: new Map(), fails: new Map(), log: [], busy: new Set(), timer: null, bcast: null, kickT: null, started: false, error: null };

const log = (msg, level) => { rt.log.unshift({ t: Date.now(), msg, level: level || 'info' }); if (rt.log.length > 80) rt.log.pop(); };
const b64 = (b) => b.toString('base64');
const unb64 = (s) => Buffer.from(s, 'base64');
const sameShare = (a, b) => COLLS.every((c) => !!a[c] === !!b[c]);
const meet = (a, b) => { const o = {}; COLLS.forEach((c) => { o[c] = !!a[c] && !!b[c]; }); return o; };
const uploads = () => path.join(process.env.APPDATA, process.env.APPNAME, 'uploads');
const observedAddress = (ip,port) => /^\d+\.\d+\.\d+\.\d+$/.test(ip) && Number.isInteger(Number(port)) && Number(port)>0 && Number(port)<=65535 ? ip+':'+Number(port) : null;
const safeName = (n) => typeof n === 'string' && /^[\w.\-]{1,120}$/.test(n) && !n.startsWith('.');

function addresses() {
  const out = [];
  let ifs; try { ifs = os.networkInterfaces(); } catch (_) { return out; }
  for (const name of Object.keys(ifs)) for (const i of ifs[name] || []) {
    if (i.family === 'IPv4' && !i.internal) out.push({ ip: i.address, mask: i.netmask, iface: name, linkLocal: i.address.startsWith('169.254.') });
  }
  return out;
}

/* ------------------------------ server side ------------------------------ */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function failure(ip) {
  const f = rt.fails.get(ip) || { n: 0, t: Date.now() };
  if (Date.now() - f.t > 60000) { f.n = 0; f.t = Date.now(); }
  f.n++; rt.fails.set(ip, f);
}
const blocked = (ip) => { const f = rt.fails.get(ip); return f && f.n > 20 && Date.now() - f.t < 60000; };

async function handle(req, res) {
  const ip = (req.socket.remoteAddress || '').replace('::ffff:', '');
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (req.method !== 'POST' || !req.url.startsWith('/s/')) { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('POS Link'); }
  if (blocked(ip)) return send(429, { e: 'slow down' });
  let env, key, peer = null, invite = null;
  const op = req.url.slice(3).replace(/[^a-z]/g, '');
  const lid = String(req.headers['x-link'] || '');
  try {
    env = JSON.parse(await readBody(req));
    peer = S.peers.find((p) => p.linkId === lid) || null;
    if (!peer) invite = S.invites.find((i) => i.linkId === lid && Date.now() - i.createdAt < INVITE_TTL) || null;
    if (!peer && !invite) { failure(ip); return send(401, { e: 'unknown link' }); }
    key = unb64((peer || invite).key);
  } catch (e) { failure(ip); return send(400, { e: 'bad request' }); }
  let msg;
  try { msg = cry.open(key, op + '|' + lid, env); } catch (e) { failure(ip); return send(401, { e: 'bad key' }); }
  const now = Date.now();
  if (Math.abs(now - msg.t) > SKEW) return send(400, { e: 'clock', detail: 'The two computers\' clocks differ by more than 10 minutes.' });
  if (rt.seen.has(msg.r)) { failure(ip); return send(400, { e: 'replay' }); }
  rt.seen.set(msg.r, now);
  for (const [k, v] of rt.seen) if (now - v > 15 * 60 * 1000) rt.seen.delete(k);
  const reply = (obj) => send(200, cry.seal(key, 'res|' + lid + '|' + msg.r, obj));
  try {
    if (op === 'hello' && invite) {
      if (!msg.deviceId || msg.deviceId === S.deviceId) return reply({ e: 'self' });
      const nk = cry.newKey();
      S.peers = S.peers.filter((p) => p.id !== msg.deviceId);
      S.peers.push({ id: msg.deviceId, name: String(msg.name || 'Partner').slice(0, 40), key: b64(nk), linkId: cry.linkId(nk), address: null, returnAddress: observedAddress(ip,msg.listenPort),
        share: invite.share, effective: null, cursors: { pull: 0, push: 0 }, addedAt: now, lastSeen: now, lastSync: 0, lastError: null });
      S.invites = S.invites.filter((i) => i.linkId !== invite.linkId);
      save(); log('Linked with ' + msg.name);
      return reply({ deviceId: S.deviceId, name: S.deviceName, newKey: b64(nk), share: invite.share });
    }
    if (!peer) return reply({ e: 'not paired' });
    peer.lastSeen = now; peer.lastSeenIp = ip;
    const reverse=observedAddress(ip,msg.listenPort);
    if (reverse && peer.returnAddress!==reverse) { peer.returnAddress=reverse; save(); }
    if (op === 'exchange') {
      const eff = meet(peer.share, msg.share || {});
      let want = [];
      let imported = null;
      if (msg.push && msg.push.records && msg.push.records.length) {
        imported = await replica.importRecords(msg.push.records, peer.id, eff);
        want = (imported.files || []).filter((f) => safeName(f) && !fs.existsSync(path.join(uploads(), f)));
      }
      const out = await replica.exportSince(Math.max(0, Number(msg.pull) || 0), Math.min(Number(msg.limit) || LIMIT, 1000), eff, peer.id);
      peer.effective = eff;
      return reply({ records: out.records, next: out.next, more: out.more, share: eff, want, name: S.deviceName, pushed: imported ? imported.applied : 0 });
    }
    if (op === 'getfile') {
      if (!safeName(msg.name)) return reply({ e: 'bad name' });
      const p = path.join(uploads(), msg.name);
      if (!fs.existsSync(p) || fs.statSync(p).size > 2.5 * 1024 * 1024) return reply({ e: 'missing' });
      return reply({ name: msg.name, data: b64(fs.readFileSync(p)) });
    }
    if (op === 'putfile') {
      if (!safeName(msg.name) || !msg.data) return reply({ e: 'bad name' });
      const p = path.join(uploads(), msg.name);
      fs.mkdirSync(uploads(), { recursive: true });
      if (!fs.existsSync(p)) fs.writeFileSync(p, unb64(msg.data));
      return reply({ ok: true });
    }
    if (op === 'bye') {
      S.peers = S.peers.filter((p) => p.id !== peer.id); save(); log(peer.name + ' ended the link', 'warn');
      return reply({ ok: true });
    }
    if (op === 'ping') return reply({ ok: true, name: S.deviceName, id: S.deviceId });
    return reply({ e: 'unknown op' });
  } catch (e) {
    log('Error handling ' + op + ': ' + e.message, 'error');
    return send(500, { e: 'server error' });
  }
}

/* ------------------------------ client side ------------------------------ */
function parseAddress(a) {
  a = String(a || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!a) throw new Error('Enter the other computer\'s address.');
  const m = /^(.*?)(?::(\d{1,5}))?$/.exec(a);
  return { host: m[1], port: Number(m[2] || 47321) };
}
function post(address, op, key, lid, payload, timeout) {
  return new Promise((resolve, reject) => {
    const { host, port } = parseAddress(address);
    const r = cry.newCode() + Date.now();
    const body = JSON.stringify(cry.seal(key, op + '|' + lid, Object.assign({ t: Date.now(), r }, payload)));
    const req = http.request({ host, port, method: 'POST', path: '/s/' + op, timeout: timeout || 15000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'x-link': lid } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let j; try { j = JSON.parse(text); } catch (_) { return reject(new Error('Not a POS Link device at that address.')); }
        if (res.statusCode !== 200) {
          const err = new Error(j.detail || ({ 'unknown link': 'That link is not known on the other computer (code used, expired, or unlinked).', 'bad key': 'Wrong code.', clock: 'Clocks differ.', 'slow down': 'Too many attempts. Wait a minute.' }[j.e] || 'Refused (' + res.statusCode + ').'));
          err.code = j.e; return reject(err);
        }
        try { resolve(cry.open(key, 'res|' + lid + '|' + r, j)); } catch (e) { reject(new Error('Reply could not be verified.')); }
      });
    });
    req.on('timeout', () => { req.destroy(new Error('Timed out. Is the other computer on and reachable?')); });
    req.on('error', (e) => reject(e.code === 'ECONNREFUSED' ? new Error('Connection refused. Turn on POS Link on the other computer and check the port.') : e));
    req.end(body);
  });
}
const call = (peer, op, payload, timeout) => post(peer.address, op, unb64(peer.key), peer.linkId, payload, timeout);

async function fetchFiles(peer, names) {
  fs.mkdirSync(uploads(), { recursive: true });
  for (const n of names) {
    if (!safeName(n) || fs.existsSync(path.join(uploads(), n))) continue;
    try {
      const r = await call(peer, 'getfile', { name: n });
      if (r.data) fs.writeFileSync(path.join(uploads(), n), unb64(r.data));
    } catch (_) {}
  }
}

async function syncPeer(peer) {
  if (!S.enabled || !peer.address || peer.paused || rt.busy.has(peer.id)) return;
  const f = rt.fails.get('peer:' + peer.id);
  if (f && Date.now() < f.until) return;
  rt.busy.add(peer.id);
  let sentTotal = 0, gotTotal = 0;
  try {
    let pull = Math.max(0, peer.cursors.pull - OVERLAP);
    let push = Math.max(0, peer.cursors.push - OVERLAP);
    for (let i = 0; i < 400; i++) {
      if (!S.enabled || peer.paused) return;
      const used = peer.effective || peer.share;
      const out = await replica.exportSince(push, LIMIT, meet(peer.share, used), peer.id);
      if (!S.enabled || peer.paused) return;
      const r = await call(peer, 'exchange', { pull, push: { records: out.records }, share: peer.share, limit: LIMIT, listenPort:rt.port }, 30000);
      if (!S.enabled || peer.paused) return;
      if (r.e) throw new Error('Partner replied: ' + r.e);
      const changed = !sameShare(r.share, meet(peer.share, used));
      peer.effective = r.share;
      if (!changed) { peer.cursors.push = out.next; push = out.next; sentTotal += r.pushed || 0; }
      const imp = await replica.importRecords(r.records, peer.id, r.share);
      gotTotal += imp.applied;
      peer.cursors.pull = r.next; pull = r.next;
      if (imp.errors) log('Skipped ' + imp.errors + ' record(s): ' + imp.lastError, 'warn');
      const missing = (r.want || []);
      if (missing.length) for (const n of missing) {
        const p = path.join(uploads(), n);
        if (safeName(n) && fs.existsSync(p)) { try { await call(peer, 'putfile', { name: n, data: b64(fs.readFileSync(p)) }); } catch (_) {} }
      }
      if (!imp.errors) { /* ok */ }
      if (imp.files && imp.files.length) await fetchFiles(peer, imp.files);
      if (!changed && !out.more && !r.more) break;
    }
    peer.lastSync = Date.now(); peer.lastError = null; peer.sent = (peer.sent || 0) + sentTotal; peer.got = (peer.got || 0) + gotTotal;
    rt.fails.delete('peer:' + peer.id);
    if (sentTotal || gotTotal) log(peer.name + ': sent ' + sentTotal + ', received ' + gotTotal);
    save();
  } catch (e) {
    peer.lastError = e.message;
    const n = ((rt.fails.get('peer:' + peer.id) || {}).n || 0) + 1;
    rt.fails.set('peer:' + peer.id, { n, until: Date.now() + Math.min(60000, 2000 * Math.pow(2, n)) });
    if (n === 1) log(peer.name + ': ' + e.message, 'warn');
    if (e.code === 'unknown link') { peer.lastError = 'The other computer no longer has this link.'; peer.paused = true; }
    save();
  } finally { rt.busy.delete(peer.id); }
}

async function syncAll() { for (const p of S.peers.slice()) await syncPeer(p); }
function kick() { if (!rt.started || !S.enabled) return; clearTimeout(rt.kickT); rt.kickT = setTimeout(() => { syncAll().catch(() => {}); }, 700); }

/* ------------------------------ discovery ------------------------------ */
const ipToInt = (ip) => ip.split('.').reduce((a, b) => (a << 8) + Number(b), 0) >>> 0;
const intToIp = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
function broadcastTargets() {
  const t = new Set(['255.255.255.255']);
  addresses().forEach((a) => { const ip = ipToInt(a.ip), m = ipToInt(a.mask); t.add(intToIp(((ip & m) | (~m >>> 0)) >>> 0)); });
  return [...t];
}
function startDiscovery() {
  try {
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    s.on('error', (e) => { log('Discovery unavailable: ' + e.message, 'warn'); try { s.close(); } catch (_) {} rt.udp = null; });
    s.on('message', (m, rinfo) => {
      try {
        const j = JSON.parse(m.toString());
        if (j.a !== 'pos-link' || j.id === S.deviceId) return;
        rt.found.set(j.id, { id: j.id, name: String(j.name).slice(0, 40), ip: rinfo.address, port: j.port, seen: Date.now() });
        const peer = S.peers.find((p) => p.id === j.id);
        if (peer) {
          const addr = rinfo.address + ':' + j.port;
          if (!peer.address || (peer.auto && peer.address !== addr)) { peer.address = addr; peer.auto = true; peer.lastError = null; save(); kick(); }
        }
      } catch (_) {}
    });
    s.bind(DISCOVERY_PORT, () => { s.setBroadcast(true); });
    rt.udp = s;
    const beat = () => {
      if (!rt.udp || !rt.port) return;
      const msg = Buffer.from(JSON.stringify({ a: 'pos-link', v: 1, id: S.deviceId, name: S.deviceName, port: rt.port }));
      broadcastTargets().forEach((ip) => { try { rt.udp.send(msg, DISCOVERY_PORT, ip); } catch (_) {} });
      for (const [k, v] of rt.found) if (Date.now() - v.seen > 20000) rt.found.delete(k);
    };
    rt.bcast = setInterval(beat, 4000); beat();
  } catch (e) { log('Discovery unavailable: ' + e.message, 'warn'); }
}

/* ------------------------------ lifecycle ------------------------------ */
function listen(port, tries) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => { handle(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch (_) {} }); });
    srv.headersTimeout = 20000; srv.requestTimeout = 60000;
    srv.once('error', (e) => { if (e.code === 'EADDRINUSE' && tries > 0) resolve(listen(port + 1, tries - 1)); else reject(e); });
    srv.listen(port, '0.0.0.0', () => resolve(srv));
  });
}
async function startNet() {
  if (rt.server) return;
  try {
    rt.server = await listen(S.port, 9); rt.port = rt.server.address().port; rt.error = null;
    startDiscovery();
    log('POS Link is on (port ' + rt.port + ')');
    syncAll().catch(() => {});
  } catch (e) { rt.error = 'Could not open port ' + S.port + ': ' + e.message; log(rt.error, 'error'); }
}
function stopNet() {
  if (rt.server) { rt.server.close(); rt.server = null; rt.port = null; }
  if (rt.udp) { try { rt.udp.close(); } catch (_) {} rt.udp = null; }
  clearInterval(rt.bcast); rt.found.clear();
}
async function start() {
  const c = context.get(); S = c.data; save = c.save;
  const { stores } = require('../api/db')._internal();
  await replica.attach(stores, S.deviceId);
  await require('../api/transactions').recover();
  replica.onChange(kick);
  rt.started = true;
  rt.timer = setInterval(() => { if (S.enabled) syncAll().catch(() => {}); }, INTERVAL);
  if (S.enabled) await startNet();
}
async function stop() { rt.started = false; clearInterval(rt.timer); stopNet(); }

/* ------------------------------ control API ------------------------------ */
function status() {
  const now = Date.now();
  return {
    enabled: S.enabled, deviceId: S.deviceId, deviceName: S.deviceName, port: rt.port || S.port, error: rt.error,
    addresses: addresses().map((a) => ({ ip: a.ip, iface: a.iface, linkLocal: a.linkLocal })),
    peers: S.peers.map((p) => ({
      id: p.id, name: p.name, address: p.address, auto: !!p.auto, share: p.share, paused: !!p.paused, lastSync: p.lastSync, lastSeen: p.lastSeen,
      lastError: p.lastError, sent: p.sent || 0, got: p.got || 0, addedAt: p.addedAt,
      state: p.paused ? 'paused' : p.lastError ? 'error' : p.address ? (now - (p.lastSync || 0) < INTERVAL * 4 ? 'online' : 'idle') : (now - (p.lastSeen || 0) < 30000 ? 'online' : 'waiting'),
    })),
    invites: S.invites.filter((i) => now - i.createdAt < INVITE_TTL).map((i) => ({ linkId: i.linkId, createdAt: i.createdAt, share: i.share })),
    found: [...rt.found.values()].filter((f) => !S.peers.some((p) => p.id === f.id)).map((f) => ({ id: f.id, name: f.name, address: f.ip + ':' + f.port })),
    log: rt.log.slice(0, 30),
  };
}
async function enable(on) {
  S.enabled = !!on; save();
  if (S.enabled) await startNet(); else stopNet();
  return status();
}
function rename(name) { S.deviceName = String(name || '').trim().slice(0, 40) || S.deviceName; save(); return status(); }
function createInvite(share) {
  const code = cry.newCode();
  const key = cry.keyFromCode(code);
  const sh = {}; COLLS.forEach((c) => { sh[c] = !!(share ? share[c] : require('./state').DEFAULT_SHARE[c]); });
  S.invites = S.invites.filter((i) => Date.now() - i.createdAt < INVITE_TTL);
  S.invites.push({ linkId: cry.linkId(key), key: b64(key), createdAt: Date.now(), share: sh });
  save();
  return { code, port: rt.port || S.port, addresses: addresses().map((a) => a.ip) };
}
function cancelInvite(id) { S.invites = S.invites.filter((i) => i.linkId !== id); save(); return status(); }
async function join(address, code, share) {
  parseAddress(address);
  const key = cry.keyFromCode(code);
  const lid = cry.linkId(key);
  const r = await post(address, 'hello', key, lid, { deviceId: S.deviceId, name: S.deviceName, listenPort:rt.port }, 15000);
  if (r.e === 'self') throw new Error('That is this computer.');
  if (!r.newKey) throw new Error('The other computer did not accept the code.');
  const nk = unb64(r.newKey);
  const sh = {}; COLLS.forEach((c) => { sh[c] = !!(share ? share[c] : r.share && r.share[c]); });
  S.peers = S.peers.filter((p) => p.id !== r.deviceId);
  S.peers.push({ id: r.deviceId, name: r.name, key: r.newKey, linkId: cry.linkId(nk), address: address.trim(), share: sh, effective: null,
    cursors: { pull: 0, push: 0 }, addedAt: Date.now(), lastSync: 0, lastSeen: Date.now(), lastError: null });
  save(); log('Linked with ' + r.name);
  if (!S.enabled) { S.enabled = true; save(); await startNet(); }
  syncAll().catch(() => {});
  return status();
}
function updatePeer(id, patch) {
  const p = S.peers.find((x) => x.id === id); if (!p) throw new Error('No such device');
  if (patch.address !== undefined) { p.address = patch.address ? String(patch.address).trim() : null; p.auto = false; p.paused = false; p.lastError = null; rt.fails.delete('peer:' + id); }
  if (patch.paused !== undefined) { p.paused = !!patch.paused; if (!p.paused) { p.lastError = null; rt.fails.delete('peer:' + id); } }
  if (patch.share) { COLLS.forEach((c) => { if (c in patch.share) p.share[c] = !!patch.share[c]; }); p.effective = null; p.cursors = { pull: 0, push: 0 }; }
  save(); kick(); return status();
}
async function removePeer(id) {
  const p = S.peers.find((x) => x.id === id);
  if (p && (p.address || p.returnAddress)) { try { await call({...p,address:p.address || p.returnAddress}, 'bye', {}, 4000); } catch (_) {} }
  S.peers = S.peers.filter((x) => x.id !== id); save();
  return status();
}
async function testPeer(id) {
  const p = S.peers.find((x) => x.id === id); if (!p) throw new Error('No such device');
  if (!p.address) throw new Error('No address set for this device yet.');
  const t = Date.now(); const r = await call(p, 'ping', {}, 6000);
  return { ok: !!r.ok, ms: Date.now() - t, name: r.name };
}
async function syncNow() { await syncAll(); return status(); }
function scan() {
  if (rt.udp && rt.port) {
    const msg = Buffer.from(JSON.stringify({ a: 'pos-link', v: 1, id: S.deviceId, name: S.deviceName, port: rt.port }));
    broadcastTargets().forEach((ip) => { try { rt.udp.send(msg, DISCOVERY_PORT, ip); } catch (_) {} });
  }
  return status();
}

module.exports = { start, stop, status, enable, rename, createInvite, cancelInvite, join, updatePeer, removePeer, testPeer, syncNow, scan, _rt: rt };
