'use strict';
const app=require('express')(),db=require('./db'),Inventory=require('./inventory'),auth=require('./auth'),report=require('../shared/sales-report');
const {wrap,fail,text,money,number,byId,freshId,expired,locked}=require('./common');
const crypto=require('crypto');
app.use(require('body-parser').json());
const validToken=t=>typeof t==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(t);
const fromCents=n=>(n/100).toFixed(2);
const customerId=c=>c&&typeof c==='object'?c.id:null;
function saleToken(tx){return tx.checkout_token}
async function complete(entry){
 const tx=entry.transaction,old=await byId(db.transactions,tx._id);
 if(old&&old.checkout_token===tx.checkout_token&&Number(old.status)===1){
   await db.checkoutJournal.removeAsync({_id:entry._id},{});return old;
 }
 if(old&&Number(old.status)===1)fail(409,'Existing paid order conflicts with checkout recovery.');
 // Journal is persisted before any stock changes. Inventory movements use a deterministic key.
 if(entry.movements?.length)await Inventory.decrementInventory(entry.movements,entry._id);
 if(old)await db.transactions.updateAsync({_id:old._id},tx,{});else await db.transactions.insertAsync(tx);
 await db.checkoutJournal.removeAsync({_id:entry._id},{});
 return tx;
}
async function recoverInner(){
 for(const entry of await db.checkoutJournal.findAsync({}).sort({created:1}))await complete(entry);
}
function recover(){return locked(recoverInner)}
function canSee(req,tx){return auth.can(req.user,'perm_transactions')||String(req.user?._id)===String(tx.user_id)||Number(tx.status)===0}
async function build(req,old){
 const b=req.body,u=req.user;
 if(!b||!u||!Number.isSafeInteger(Number(b._id))||Number(b._id)<=0||![0,1].includes(Number(b.status))||!Array.isArray(b.items)||!b.items.length||b.items.length>500||!validToken(b.checkout_token))fail(400,'Invalid transaction.');
 if(b.date==null||!Number.isFinite(new Date(b.date).getTime()))fail(400,'Invalid sale date.');
 const status=Number(b.status),settings=(await db.settings.findOneAsync({_id:1}))?.settings||{symbol:'KES',store:'POS',charge_tax:false,percentage:'0'};
 const receipt_settings=Object.fromEntries(['store','symbol','tax','percentage','charge_tax','contact','address_one','address_two','footer','img'].map(k=>[k,settings[k]??(k==='charge_tax'?false:'')]));
 const inventory=new Map((await db.inventory.findAsync({})).map(p=>[String(p._id),p])),cats=new Map((await db.categories.findAsync({})).map(c=>[String(c._id),c.name]));
 let gross=0,items=[],quantities=new Map();
 for(const line of b.items){
   const prod=inventory.get(String(line.id));if(!prod)fail(409,'A product no longer exists. Reopen the cart.');
   if(status===1&&expired(prod.expirationDate))fail(409,'Expired or invalid-expiry product: '+prod.name);
   const price=money(prod.price,'catalogue price'),qty=number(line.quantity,'quantity',{min:1,max:1e6,integer:true});
   if(money(line.price,'item price')!==price)fail(409,'Price changed for '+prod.name+'. Reopen the cart.');
   gross+=price*qty;if(!Number.isSafeInteger(gross)||gross>1e12)fail(400,'Sale exceeds the supported amount.');
   quantities.set(String(prod._id),(quantities.get(String(prod._id))||0)+qty);
   items.push({id:prod._id,sku:String(prod.barcode??''),product_name:prod.name,quantity:qty,price:price/100,cost:prod.cost==null||prod.cost===''?null:Number(prod.cost),category_name:cats.get(String(prod.category))||'Uncategorized',tracked:Number(prod.stock)===1});
 }
 if(status===1)for(const [key,qty] of quantities){const p=inventory.get(key);if(Number(p.stock)===1&&(!Number.isFinite(Number(p.quantity))||Number(p.quantity)<qty))fail(409,'Insufficient stock: '+p.name)}
 const discount=money(b.discount,'discount',true);if(discount>gross)fail(400,'Discount cannot exceed subtotal.');
 const net=gross-discount,rate=settings.charge_tax?number(settings.percentage,'VAT rate',{max:100}):0,tax=Math.round(net*rate/100),total=net+tax;
 if(money(b.total,'sale total')!==total||money(b.tax,'tax',true)!==tax)fail(409,'Sale total or tax changed. Reopen the cart.');
 let paid=0,change=0,payment_type='';
 if(status===1){
   paid=money(b.paid,'payment');if(paid<total)fail(400,'Payment does not cover total.');
   payment_type=b.payment_type;if(!['Cash','Card'].includes(payment_type))fail(400,'Select Cash or Card.');
   if(payment_type==='Card'&&paid!==total)fail(400,'Card amount must equal total.');change=paid-total;
 }
 let customer=0,ref_number=text(b.ref_number,'reference',120);
 if(b.customer!==0&&b.customer!=='0'&&b.customer!=null){
   const c=await byId(db.customers,customerId(b.customer));if(!c)fail(400,'Customer not found.');
   customer={id:c._id,name:c.name};
 }
 if(status===0&&!ref_number&&!customer)fail(400,'Choose a customer or enter a reference before holding the order.');
 const till=Number(require('../sync/context').get().data.till)||1;
 if(number(b.till??till,'till',{min:1,max:9999,integer:true})!==till)fail(409,'Till configuration changed. Refresh POS.');
 // Payment reference only. Reject plausible full card PANs; never accept PIN/CVV data.
 const payment_info=status===1&&payment_type==='Card'?text(b.payment_info,'payment reference',100):'';
 if(payment_info&&/(?:\d[ -]?){13,19}/.test(payment_info))fail(400,'Enter a non-sensitive payment reference, never a card number.');
 return {_id:old?old._id:Number(b._id),order:old?.order??Number(b._id),checkout_token:b.checkout_token,status,date:new Date(Date.now()).toISOString(),items,
  subtotal:fromCents(gross),netSubtotal:fromCents(net),discount:fromCents(discount),tax:fromCents(tax),total:fromCents(total),paid:status===1?fromCents(paid):'',change:status===1?fromCents(change):'',
  ref_number,customer,till,user_id:u._id,user:u.fullname,payment_type,payment_info,order_type:1,receipt_settings};
}
function submit(req,res,update){
 return locked(async()=>{
   await recoverInner();
   const b=req.body||{},old=await byId(db.transactions,b._id);
   if(old&&old.checkout_token===b.checkout_token&&validToken(b.checkout_token)&&canSee(req,old))return res.json(old);
   if(update&&!old)fail(404,'Order not found.');
   if(old&&(!update||Number(old.status)===1))fail(409,'Order already exists or is paid.');
   if(old&&!canSee(req,old))fail(403,'Permission denied.');
   const tx=await build(req,old);
   if(tx.status===0){if(old)await db.transactions.updateAsync({_id:old._id},tx,{});else await db.transactions.insertAsync(tx);return res.json(tx)}
   const entry={_id:'checkout-'+crypto.randomUUID(),transaction:tx,movements:tx.items,created:Date.now()};
   await db.checkoutJournal.insertAsync(entry);
   await complete(entry);
   res.json(tx);
 });
}
app.get('/all',wrap(async(req,res)=>{await recover();res.json(await db.transactions.findAsync({}))}));
app.get('/on-hold',wrap(async(req,res)=>{await recover();res.json((await db.transactions.findAsync({status:0})).filter(t=>typeof t.ref_number==='string'&&t.ref_number.trim()))}));
app.get('/customer-orders',wrap(async(req,res)=>{await recover();res.json((await db.transactions.findAsync({status:0})).filter(t=>customerId(t.customer)!=null&&!t.ref_number))}));
app.get('/by-date',wrap(async(req,res)=>{await recover();try{report.filters(req.query)}catch(e){fail(400,e.message)}res.json(report.select(await db.transactions.findAsync({}),req.query))}));
app.post('/new',wrap((req,res)=>submit(req,res,false)));
app.put('/new',wrap((req,res)=>submit(req,res,true)));
app.post('/delete',wrap(async(req,res)=>locked(async()=>{
 await recoverInner();const old=await byId(db.transactions,req.body.orderId);if(!old)fail(404,'Order not found.');if(Number(old.status)===1)fail(409,'Paid sales cannot be deleted. Use an authorized refund.');
 await db.transactions.removeAsync({_id:old._id},{});res.sendStatus(200);
})));
app.post('/refund',wrap(async(req,res)=>locked(async()=>{
 await recoverInner();if(!auth.admin(req.user))fail(403,'Only an administrator can authorize refunds.');
 const original=await byId(db.transactions,req.body.orderId);if(!original||Number(original.status)!==1||original.kind==='refund')fail(404,'Paid sale not found.');
 const origin=require('../sync/replica').getCtx()?.origin;
 if(original._origin&&original._origin!==origin)fail(409,'Refund the transaction on the original till to prevent duplicate refunds.');
 const key=original._gid||String(original._id);
 if(await db.transactions.findOneAsync({kind:'refund',refund_of:key}))fail(409,'This sale has already been refunded.');
 const reason=text(req.body.reason,'refund reason',250,true),restock=req.body.restock===true;
 const items=(original.items||original.products||[]).map(i=>({...i,quantity:-Number(i.quantity)}));
 const movements=[];
 if(restock)for(const i of items){
   const p=await byId(db.inventory,i.id);if(!p||expired(p.expirationDate)||Number(p.stock)!==1)fail(409,'Cannot restock an expired, missing or untracked product. Refund without restocking.');
   movements.push({...i,tracked:true});
 }
 const id=await freshId(db.transactions);
 const tx={...original,_id:id,order:id,kind:'refund',refund_of:key,refund_order:original.order,refund_reason:reason,restocked:restock,checkout_token:crypto.randomUUID(),date:new Date(Date.now()).toISOString(),user_id:req.user._id,user:req.user.fullname,items,total:(-Number(original.total)).toFixed(2),subtotal:(-Number(original.subtotal||0)).toFixed(2),netSubtotal:(-Number(original.netSubtotal||original.subtotal||0)).toFixed(2),discount:(-Number(original.discount||0)).toFixed(2),tax:(-Number(original.tax||0)).toFixed(2),paid:(-Number(original.total)).toFixed(2),change:'0.00',payment_type:'Refund',payment_info:''};
 for(const k of ['_gid','_origin','_ts','_seq','_src'])delete tx[k];
 const entry={_id:'refund-'+crypto.randomUUID(),transaction:tx,movements,created:Date.now()};await db.checkoutJournal.insertAsync(entry);await complete(entry);res.json({id:tx._id});
})));
app.get('/:transactionId',wrap(async(req,res)=>{await recover();const tx=await byId(db.transactions,req.params.transactionId);if(!tx)fail(404,'Order not found.');if(!canSee(req,tx))fail(403,'Permission denied.');res.json(tx)}));
module.exports=app;module.exports.recover=recover;
