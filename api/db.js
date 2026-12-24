/**
 * Shared NeDB Datastore singletons.
 *
 * WHY: NeDB is in-memory. Multiple `new Datastore()` calls on the same file
 * create isolated in-memory stores — writes to one are invisible to another.
 * Every API module must use these shared instances so all reads/writes go
 * through one memory space.
 *
 * LAZY INIT: We defer creation until first access so that
 * process.env.APPNAME / APPDATA are guaranteed to be set by server.js first.
 */

'use strict';

const Datastore = require('@seald-io/nedb');
const path      = require('path');

let _stores = null;

function stores() {
  if (_stores) return _stores;

  const appName = process.env.APPNAME;
  const appData = process.env.APPDATA;

  if (!appName || !appData) {
    throw new Error('[db.js] process.env.APPNAME / APPDATA not set. ' +
                    'Ensure server.js sets them before requiring API modules.');
  }

  const dir = path.join(appData, appName, 'server', 'databases');
  require('fs').mkdirSync(path.join(appData,appName,'uploads'),{recursive:true});

  function make(name) {
    return new Datastore({ filename: path.join(dir, name), autoload: true });
  }

  _stores = {
    transactions: make('transactions.db'),
    inventory:    make('inventory.db'),
    customers:    make('customers.db'),
    categories:   make('categories.db'),
    settings:     make('settings.db'),
    users:        make('users.db'),
    // used by the POS Link replication layer (sync/replica.js)
    stockmoves:   make('stockmoves.db'),
    tombstones:   make('tombstones.db'),
    checkoutJournal:make('checkout-journal.db'),
  };

  return _stores;
}

/**
 * Expose each store as a lazily-evaluated property so code can do:
 *   const shared = require('./db');
 *   shared.transactions.find(...)
 */
module.exports = new Proxy({}, {
  get: function (_, key) {
    if (key === '_reset') return _reset;
    if (key === '_internal') return function () { return { stores: stores() }; };
    return stores()[key];
  }
});

/**
 * _reset()
 * Wipe all records from every shared in-memory store and insert a fresh
 * default admin. Called by system.js so the live stores are actually cleared
 * (not just the disk files, which the running process would never re-read).
 */
function _reset(callback0) {
  // A reset only empties THIS computer; linked devices keep their data.
  const replica = require('../sync/replica');
  replica.setSuppress(true);
  const callback = function (e) { replica.setSuppress(false); callback0(e); };
  const s = stores();
  const bcrypt = require('bcryptjs');
  let pending = 8; // non-users stores to wipe

  function done(err) {
    if (err) return callback(err);
    pending--;
    if (pending > 0) return;

    // All cleared — insert default admin into the live users store
    const hashedPassword = bcrypt.hashSync('admin', 10);
    const defaultAdmin = {
      _id: 1,
      username: 'admin',
      password: hashedPassword,
      name: 'Administrator',
      role: 'admin',
      mustChangePassword:true,
      fullname: 'Administrator',
      perm_products:1,perm_categories:1,perm_transactions:1,perm_users:1,perm_settings:1,status:"",
      permissions: {
        sales: true, inventory: true, reports: true, settings: true, users: true
      },
      created_at: new Date().toISOString()
    };

    s.users.remove({}, { multi: true }, function (err2) {
      if (err2) return callback(err2);
      s.users.insert(defaultAdmin, function (err3) {
        callback(err3 || null);
      });
    });
  }

  s.transactions.remove({}, { multi: true }, done);
  s.inventory.remove({},    { multi: true }, done);
  s.customers.remove({},    { multi: true }, done);
  s.categories.remove({},   { multi: true }, done);
  s.settings.remove({},     { multi: true }, done);
  s.stockmoves.remove({},   { multi: true }, done);
  s.tombstones.remove({},   { multi: true }, done);
  s.checkoutJournal.remove({}, {multi:true},done);
}
