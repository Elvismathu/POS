// Runs one headless copy of the POS server (no Electron) for the link tests.
const fs = require('fs');
const path = require('path');
const root = process.argv[2];
process.env.APPDATA = root; process.env.APPNAME = 'pos';
process.env.POS_LINK_PORT = process.argv[3];
fs.mkdirSync(path.join(root, 'pos', 'uploads'), { recursive: true });
const express = require('express')();
express.use('/api/inventory', require('../../api/inventory'));
express.use('/api/customers', require('../../api/customers'));
express.use('/api/categories', require('../../api/categories'));
express.use('/api/settings', require('../../api/settings'));
express.use('/api/users', require('../../api/users'));
express.use('/api/sync', require('../../sync/routes'));
express.use('/api', require('../../api/transactions'));
const srv = express.listen(0, '127.0.0.1', async () => {
  await require('../../sync/service').start();
  console.log('READY ' + srv.address().port);
});
