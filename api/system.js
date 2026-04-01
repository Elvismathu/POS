'use strict';

const app        = require('express')();
const bodyParser = require('body-parser');
const fs         = require('fs');
const path       = require('path');
const shared     = require('./db');

const appName = process.env.APPNAME;
const appData = process.env.APPDATA;
const uploadsDirectory = path.join(appData || '', appName || '', 'uploads');

app.use(bodyParser.json());
module.exports = app;

/* ── GET / ─────────────────────────────────────────────────────────────────── */
app.get('/', function (req, res) {
  res.send('System Management API');
});

/* ── POST /reset ────────────────────────────────────────────────────────────── */
/**
 * Wipes every record from every shared in-memory Datastore, re-inserts the
 * default admin, and clears the uploads folder.
 *
 * We do NOT delete .db files because the server process keeps running after
 * the frontend reloads — deleting files only clears disk, not the live
 * in-memory stores that all API routes read from.
 */
app.post('/reset', function (req, res) {
  if (req.body.confirmation !== 'RESET_SYSTEM_CONFIRMED') {
    return res.status(400).send({
      error: 'Reset confirmation required.'
    });
  }

  // Clear uploads directory (product images etc.)
  try {
    if (fs.existsSync(uploadsDirectory)) {
      fs.readdirSync(uploadsDirectory).forEach(function (file) {
        var fp = path.join(uploadsDirectory, file);
        if (fs.lstatSync(fp).isFile()) fs.unlinkSync(fp);
      });
    }
  } catch (e) {
    console.error('[system/reset] uploads clear error:', e.message);
  }

  // Wipe all shared in-memory stores and re-create default admin
  shared._reset(function (err) {
    if (err) {
      console.error('[system/reset] error:', err);
      return res.status(500).send({
        error: 'Reset failed: ' + err.message
      });
    }

    console.log('[system/reset] completed successfully');
    res.send({
      success: true,
      message: 'System has been successfully reset.',
      defaultCredentials: { username: 'admin', password: 'admin' },
      timestamp: new Date().toISOString()
    });
  });
});

/* ── GET /info ──────────────────────────────────────────────────────────────── */
app.get('/info', function (req, res) {
  var dbDir = path.join(appData, appName, 'server', 'databases');
  var names = ['inventory.db','transactions.db','customers.db',
               'categories.db','settings.db','users.db'];
  var info = {}, total = 0;

  names.forEach(function (n) {
    var p = path.join(dbDir, n);
    if (fs.existsSync(p)) {
      var s = fs.statSync(p);
      info[n] = { exists: true, size: s.size,
                  sizeInKB: (s.size/1024).toFixed(2), modified: s.mtime };
      total += s.size;
    } else {
      info[n] = { exists: false };
    }
  });

  res.send({
    databases: info,
    totalSize: total,
    totalSizeInKB: (total/1024).toFixed(2),
    totalSizeInMB: (total/1024/1024).toFixed(2),
    dbDirectory: dbDir
  });
});

/* ── POST /backup ───────────────────────────────────────────────────────────── */
app.post('/backup', function (req, res) {
  try {
    var ts      = new Date().toISOString().replace(/:/g,'-').split('.')[0];
    var destDir = path.join(appData, appName, 'backups', ts);
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

    var dbDir   = path.join(appData, appName, 'server', 'databases');
    var names   = ['inventory.db','transactions.db','customers.db',
                   'categories.db','settings.db','users.db'];
    var backed  = [];

    names.forEach(function (n) {
      var src = path.join(dbDir, n);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(destDir, n));
        backed.push(n);
      }
    });

    res.send({
      success: true,
      message: 'Backup completed successfully',
      backupLocation: destDir,
      filesBackedUp: backed,
      timestamp: ts
    });
  } catch (e) {
    res.status(500).send({ error: 'Backup failed: ' + e.message });
  }
});
