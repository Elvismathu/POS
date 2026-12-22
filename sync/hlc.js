'use strict';
/** Monotonic hybrid clock: wall-clock ms that never repeats or goes backwards. */
let last = 0;
const DAY = 24 * 3600 * 1000;
function now() { const t = Date.now(); last = t > last ? t : last + 1; return last; }
function observe(ts) { if (typeof ts === 'number' && ts > last && ts < Date.now() + DAY) last = ts; }
module.exports = { now, observe };
