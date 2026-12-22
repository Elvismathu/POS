'use strict';
const express = require('express');
const svc = require('./service');
const router = express.Router();
router.use(express.json());
// Control endpoints are for this computer's own window only.
router.use((req, res, next) => {
  const a = (req.socket.remoteAddress || '').replace('::ffff:', '');
  if (a === '127.0.0.1' || a === '::1') return next();
  res.status(403).json({ error: 'Local only' });
});
const wrap = (fn) => (req, res) => Promise.resolve().then(() => fn(req)).then((r) => res.json(r)).catch((e) => res.status(400).json({ error: e.message }));
router.get('/status', wrap(() => svc.status()));
router.post('/enable', wrap((r) => svc.enable(r.body.enabled)));
router.post('/name', wrap((r) => svc.rename(r.body.name)));
router.post('/invite', wrap((r) => svc.createInvite(r.body.share)));
router.delete('/invite/:id', wrap((r) => svc.cancelInvite(r.params.id)));
router.post('/join', wrap((r) => svc.join(r.body.address, r.body.code, r.body.share)));
router.post('/peer/:id', wrap((r) => svc.updatePeer(r.params.id, r.body)));
router.post('/peer/:id/test', wrap((r) => svc.testPeer(r.params.id)));
router.delete('/peer/:id', wrap((r) => svc.removePeer(r.params.id)));
router.post('/sync', wrap(() => svc.syncNow()));
router.post('/scan', wrap(() => svc.scan()));
module.exports = router;
