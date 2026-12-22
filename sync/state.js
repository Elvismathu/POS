'use strict';
/** Persistent link settings: device identity, peers, open invitations. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const DEFAULT_SHARE = { inventory: true, categories: true, customers: true, transactions: true, users: false, settings: false };

function create(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'link.json');
  let s = null;
  try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) {}
  if (!s) s = {};
  s.deviceId = s.deviceId || crypto.randomBytes(6).toString('hex');
  s.deviceName = s.deviceName || (os.hostname() || 'Counter').slice(0, 40);
  s.enabled = !!s.enabled;
  s.port = s.port || Number(process.env.POS_LINK_PORT) || 47321;
  s.peers = s.peers || [];
  s.invites = s.invites || [];
  function save() {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
  }
  save();
  return { data: s, save, DEFAULT_SHARE };
}
module.exports = { create, DEFAULT_SHARE };
