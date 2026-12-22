'use strict';
const path = require('path');
let c = null;
function get() {
  if (!c) c = require('./state').create(path.join(process.env.APPDATA, process.env.APPNAME, 'sync'));
  return c;
}
module.exports = { get };
