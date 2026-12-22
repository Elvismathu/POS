'use strict';
/**
 * Link crypto. Every message is AES-256-GCM sealed with a key only the two
 * paired devices hold. A link code (invite) is turned into a one-time key; at
 * first contact the host hands the joiner a fresh random key sealed under it.
 */
const crypto = require('crypto');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

function newCode() {
  const bytes = crypto.randomBytes(20);
  let s = '';
  for (let i = 0; i < 20; i++) s += ALPHABET[bytes[i] % 32];
  return s.match(/.{4}/g).join('-');
}
function normalizeCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z2-9]/g, ''); }
function keyFromCode(code) {
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.from(normalizeCode(code)), Buffer.from('pos-link-v1'), Buffer.from('invite'), 32));
}
function newKey() { return crypto.randomBytes(32); }
function linkId(key) { return crypto.createHmac('sha256', key).update('link-id').digest('hex').slice(0, 16); }

function seal(key, aad, obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { n: iv.toString('base64'), c: Buffer.concat([ct, c.getAuthTag()]).toString('base64') };
}
function open(key, aad, env) {
  if (!env || typeof env.n !== 'string' || typeof env.c !== 'string') throw new Error('bad envelope');
  const iv = Buffer.from(env.n, 'base64');
  const buf = Buffer.from(env.c, 'base64');
  if (iv.length !== 12 || buf.length < 17) throw new Error('bad envelope');
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(buf.subarray(buf.length - 16));
  return JSON.parse(Buffer.concat([d.update(buf.subarray(0, buf.length - 16)), d.final()]).toString('utf8'));
}
module.exports = { newCode, normalizeCode, keyFromCode, newKey, linkId, seal, open };
