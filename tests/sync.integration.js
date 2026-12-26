// End-to-end test of POS Link: two real server instances, real sockets.
// Run: node tests/sync.integration.js
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const http = require('http');
const cry = require('../sync/crypto');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'poslink-'));
const procs = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
const ok = (name) => { passed++; console.log('  ✓ ' + name); };

function start(name, linkPort) {
  const dir = path.join(tmp, name);
  const p = spawn(process.execPath, [path.join(__dirname, 'helpers/peer.js'), dir, String(linkPort)], { stdio: ['ignore', 'pipe', 'pipe'] });
  procs.push(p);
  p.stderr.on('data', (d) => { if (process.env.DEBUG) process.stderr.write('[' + name + '] ' + d); });
  return new Promise((resolve, reject) => {
    p.stdout.on('data', (d) => { const m = /READY (\d+)/.exec(d.toString()); if (m) resolve({ name, dir, linkPort, api: 'http://127.0.0.1:' + m[1], proc: p }); });
    p.on('exit', (c) => reject(new Error(name + ' exited ' + c)));
  });
}
async function signIn(n){
 await fetch(n.api+'/api/users/check');
 const login=async(password)=>(await fetch(n.api+'/api/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'admin',password})})).json();
 let d=await login('SyntheticAdmin123');
 if(!d.auth){d=await login('admin');assert(d.auth);const r=await fetch(n.api+'/api/users/password',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+d.token},body:JSON.stringify({current:'admin',password:'SyntheticAdmin123',confirm:'SyntheticAdmin123'})});assert.equal(r.status,200);d=await r.json()}
 n.token=d.token;
}
const j = async (n, method, url, body) => {
  if(!n.token)await signIn(n);
  const r = await fetch(n.api + url, { method, headers: {Authorization:'Bearer '+n.token,...(body?{'Content-Type':'application/json'}:{})}, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let v; try { v = JSON.parse(t); } catch (_) { v = t; }
  if (!r.ok) throw Object.assign(new Error(typeof v === 'object' && v.error ? v.error : t), { status: r.status });
  return v;
};
async function addProduct(n, f) {
  if(!n.token)await signIn(n);const fd = new FormData();
  Object.entries(f).forEach(([k, v]) => fd.append(k, v));
  const r = await fetch(n.api + '/api/inventory/product', { method: 'POST', headers:{Authorization:'Bearer '+n.token},body: fd });
  assert.strictEqual(r.status, 200);
}
const products = (n) => j(n, 'GET', '/api/inventory/products');
async function waitFor(fn, what, ms = 25000) {
  const t = Date.now(); let last;
  while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch (e) { last = e; } await sleep(300); }
  throw new Error('Timed out waiting for: ' + what + (last ? ' (' + last.message + ')' : ''));
}
const form = (o) => Object.assign({ id: '', img: '', remove: '', category: '0', barcode: '111', price: '10', expirationDate: '01-Jan-2030', quantity: '50', minStock: '5', name: 'X' }, o);
const tx = (id, till, items) => ({ _id: id, order: id, ref_number: '', discount: 0, customer: 0, status: 1, checkout_token:'link-test-'+id+'-'+till,subtotal: items.reduce((s,i)=>s+i.price*i.quantity,0), tax: 0, order_type: 1, items, date: new Date().toISOString(), payment_type: 'Cash', payment_info: '', total: items.reduce((s,i)=>s+i.price*i.quantity,0), paid: items.reduce((s,i)=>s+i.price*i.quantity,0), change: 0, till, user: 'admin', user_id: 1 });

(async () => {
  console.log('POS Link integration test');
  const A = await start('A', 47341), B = await start('B', 47342);
  try {
    await j(A, 'POST', '/api/sync/enable', { enabled: true });
    await j(B, 'POST', '/api/sync/enable', { enabled: true });
    await j(B,'POST','/api/settings/till',{till:2});
    // pre-existing data on A (before linking)
    await j(A, 'POST', '/api/categories/category', { name: 'Antibiotics', icon: 'capsule', color: 'cobalt' });
    await addProduct(A, form({ name: 'Amoxicillin 500mg', barcode: '9001', quantity: '100', price: '250' }));
    await sleep(1100);

    // wrong code is refused
    await assert.rejects(j(B, 'POST', '/api/sync/join', { address: '127.0.0.1:47341', code: cry.newCode() }), /unknown|Wrong|link/i);
    ok('join with a wrong code is refused');

    const inv = await j(A, 'POST', '/api/sync/invite', {});
    assert.match(inv.code, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/);
    await j(B, 'POST', '/api/sync/join', { address: '127.0.0.1:47341', code: inv.code });
    await assert.rejects(j(B, 'POST', '/api/sync/join', { address: '127.0.0.1:47341', code: inv.code }), /unknown|link/i);
    ok('link code is single-use');

    let bp = await waitFor(async () => { const p = await products(B); return p.length === 1 && Number(p[0].quantity) === 100 && p[0]; }, 'product (with stock) to reach B');
    assert.strictEqual(bp.name, 'Amoxicillin 500mg'); assert.strictEqual(Number(bp.quantity), 100);
    const bc = await waitFor(async () => { const c = await j(B, 'GET', '/api/categories/all'); return c.length === 1 && c[0]; }, 'category to reach B');
    assert.strictEqual(bc.icon, 'capsule');
    assert.strictEqual(String(bp.category), '0');
    ok('existing catalogue (with category icon) copies across, quantity intact');

    // product linked to category, created on B, reaches A with correct category id
    const cat = (await j(B, 'GET', '/api/categories/all'))[0];
    await addProduct(B, form({ name: 'Paracetamol 500mg', barcode: '9002', quantity: '40', category: String(cat._id) }));
    const ap = await waitFor(async () => (await products(A)).find((p) => p.name === 'Paracetamol 500mg' && Number(p.quantity) === 40), 'product B→A');
    assert.strictEqual(Number(ap.quantity), 40);
    const acat = (await j(A, 'GET', '/api/categories/all'))[0];
    assert.strictEqual(String(ap.category), String(acat._id));
    ok('products flow both ways and keep their category');

    // simultaneous sales at both counters
    const pa = (await products(A)).find((p) => p.name === 'Amoxicillin 500mg');
    const pb = (await products(B)).find((p) => p.name === 'Amoxicillin 500mg');
    const base = Math.floor(Date.now() / 1000);
    await Promise.all([
      j(A, 'POST', '/api/new', tx(base, 1, [{ id: pa._id, product_name: 'Amoxicillin 500mg', price: 250, quantity: 2 }])),
      j(B, 'POST', '/api/new', {...tx(base, 2, [{ id: pb._id, product_name: 'Amoxicillin 500mg', price: 250, quantity: 3 }]),payment_type:'M-PESA',payment_info:'SYNCLINK01'}),
    ]);
    await waitFor(async () => {
      const [x, y] = await Promise.all([products(A), products(B)]);
      const q = (l) => Number(l.find((p) => p.name === 'Amoxicillin 500mg').quantity);
      return q(x) === 95 && q(y) === 95;
    }, 'stock 100-2-3=95 on both');
    ok('simultaneous sales at two counters both reduce stock (100 − 2 − 3 = 95)');
    await waitFor(async () => { const [x, y] = await Promise.all([j(A, 'GET', '/api/all'), j(B, 'GET', '/api/all')]); return x.length === 2 && y.length === 2; }, 'both transactions on both sides');
    const txs = await j(B, 'GET', '/api/all');
    assert.ok(txs.every((t) => txs.filter((u) => u.items[0].quantity === t.items[0].quantity).length === 1));
    for (const t of await j(A, 'GET', '/api/all')) assert.ok(t.items[0].id === pa._id, 'item references the local product');
    ok('two sales with the same order id (same second) are both kept, item references remapped');
    for(const tills of [A,B]){
      const history=await j(tills,'GET','/api/all');
      assert.ok(history.some(t=>t.payment_type==='Cash'));
      assert.ok(history.some(t=>t.payment_type==='M-PESA'&&t.payment_info==='SYNCLINK01'&&Number(t.change)===0));
    }
    ok('M-PESA method and receipt code survive replication alongside cash');

    // edits and deletes
    const full = (await products(A)).find((p) => p.name === 'Paracetamol 500mg');
    await addProduct(A, form({ id: String(full._id), name: 'Paracetamol 500mg', barcode: '9002', price: '15', quantity: String(full.quantity), category: String(full.category) }));
    await waitFor(async () => (await products(B)).find((p) => p.name === 'Paracetamol 500mg' && Number(p.price) === 15), 'price edit to reach B');
    ok('edits propagate');
    const del = (await products(B)).find((p) => p.name === 'Paracetamol 500mg');
    await j(B, 'DELETE', '/api/inventory/product/' + del._id);
    await waitFor(async () => !(await products(A)).some((p) => p.name === 'Paracetamol 500mg'), 'delete to reach A');
    ok('deletes propagate');

    // offline work then reconnect
    await j(B, 'POST', '/api/sync/enable', { enabled: false });
    const q0 = (await products(A)).find((p) => p.name === 'Amoxicillin 500mg');
    await j(A, 'POST', '/api/new', tx(base + 100, 1, [{ id: q0._id, product_name: 'a', price: Number(q0.price), quantity: 5 }]));
    await j(B, 'POST', '/api/customers/customer', { name: 'Wanjiru', phone: '0700', email: '', address: '' });
    await sleep(1500);
    assert.strictEqual((await j(A, 'GET', '/api/customers/all')).length, 0);
    await j(B, 'POST', '/api/sync/enable', { enabled: true });
    await waitFor(async () => (await j(A, 'GET', '/api/customers/all')).length === 1, 'customer reaches A after reconnect');
    await waitFor(async () => Number((await products(B)).find((p) => p.name === 'Amoxicillin 500mg').quantity) === 90, 'offline sale reaches B');
    ok('work done offline merges when the link comes back');

    // restart survives
    A.proc.kill(); await sleep(500);
    const A2 = await start('A', 47341); A.api = A2.api; A.proc = A2.proc; A.token = null;
    const q = Number((await products(A)).find((p) => p.name === 'Amoxicillin 500mg').quantity);
    assert.strictEqual(q, 90);
    await j(B, 'POST', '/api/new', tx(base + 200, 2, [{ id: (await products(B)).find((p) => p.name === 'Amoxicillin 500mg')._id, product_name: 'a', price: Number((await products(B)).find(p=>p.name==='Amoxicillin 500mg').price), quantity: 1 }]));
    await waitFor(async () => Number((await products(A)).find((p) => p.name === 'Amoxicillin 500mg').quantity) === 89, 'link resumes after restart');
    ok('link and ledger survive an app restart');

    // security: replayed packet is refused, tampering is refused
    const st = JSON.parse(fs.readFileSync(path.join(A.dir, 'pos', 'sync', 'link.json'), 'utf8'));
    const peer = st.peers[0]; const key = Buffer.from(peer.key, 'base64');
    const send = (body, lid) => new Promise((resolve) => {
      const r = http.request({ host: '127.0.0.1', port: A.linkPort, path: '/s/ping', method: 'POST', headers: { 'x-link': lid, 'Content-Length': Buffer.byteLength(body) } }, (res) => { res.resume(); resolve(res.statusCode); });
      r.end(body);
    });
    const body = JSON.stringify(cry.seal(key, 'ping|' + peer.linkId, { t: Date.now(), r: 'replay-test-1' }));
    assert.strictEqual(await send(body, peer.linkId), 200);
    assert.strictEqual(await send(body, peer.linkId), 400);
    ok('a captured packet cannot be replayed');
    const bad = JSON.parse(body); bad.c = Buffer.from(bad.c, 'base64').fill(1, 3, 6).toString('base64');
    assert.strictEqual(await send(JSON.stringify(bad), peer.linkId), 401);
    assert.strictEqual(await send(body, 'deadbeefdeadbeef'), 401);
    ok('tampered or unknown packets are refused');
    assert.strictEqual((await fetch('http://127.0.0.1:' + A.linkPort + '/')).status, 200);
    const stat = await j(A, 'GET', '/api/sync/status');
    assert.ok(!JSON.stringify(stat).includes(peer.key), 'status must not leak keys');
    ok('status never exposes keys');

    // unlink
    await j(A, 'DELETE', '/api/sync/peer/' + peer.id);
    await waitFor(async () => (await j(B, 'GET', '/api/sync/status')).peers.length === 0, 'B notices unlink');
    ok('unlinking one side removes the link on the other');
    console.log('\nAll ' + passed + ' checks passed');
  } catch (e) {
    console.error('\nFAILED:', e.stack || e); process.exitCode = 1;
  } finally { procs.forEach((p) => p.kill()); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
})();
