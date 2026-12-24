'use strict';
// Renderer state is intentionally separate from the durable sales database.
// Never reset the database when a window reloads or a cashier logs out.
function key(user,platform) {
  if (!user || user._id == null) return null;
  return 'workspace.' + encodeURIComponent(String(user._id)+'|'+(platform?.ip||'local')+'|'+(platform?.till||1)).replace(/\./g,'%2E');
}
function read(store,user,platform) {
  const k=key(user,platform);
  return k ? store.get(k,{}) : {};
}
function patch(store,user,platform,value) {
  const k=key(user,platform);
  if(k) store.set(k,{...read(store,user,platform),...value});
}
function committed(pending,tx) {
  return !!pending && !!tx && String(pending.id)===String(tx._id) && tx.checkout_token===pending.token;
}
module.exports={key,read,patch,committed};
