'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os'),Module=require('module');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'pos-integrity-'));
const oldLoad=Module._load;Module._load=function(id,...args){if(id==='electron')return{app:{getPath:()=>root}};return oldLoad.call(this,id,...args)};
process.env.PORT='0';process.env.TZ='Africa/Nairobi';
const server=require('../server'),db=require('../api/db'),inventory=require('../api/inventory'),backup=require('../shared/backup'),auth=require('../api/auth');
const {execFileSync}=require('child_process');
let token='',base;
async function req(method,url,body,credential=token,headers={}){
 const r=await fetch(base+url,{method,headers:{...(body instanceof FormData?{}:body?{'Content-Type':'application/json'}:{}),...(credential?{Authorization:'Bearer '+credential}:{}),...headers},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
 let data;try{const text=await r.text();try{data=JSON.parse(text)}catch{data=text}}catch{}return{code:r.status,data,origin:r.headers.get('access-control-allow-origin')};
}
const get=(url,t)=>req('GET',url,undefined,t),post=(url,b,t)=>req('POST',url,b,t);
const form=obj=>{const f=new FormData();for(const[k,v]of Object.entries(obj))f.append(k,v);return f};
let cat,p,customer,staff,staffToken,qty,seq=1000;
const product={id:'',img:'',remove:'',category:'0',barcode:'001234',price:'100',cost:'40',expirationDate:'31-Dec-2035',quantity:'30',minStock:'5',name:'Synthetic Medicine'};
const settings={img:'',remove:'',app:'Standalone Point of Sale',store:'Synthetic Store',address_one:'',address_two:'',contact:'',tax:'',symbol:'KES',percentage:'0',footer:''};
const tx=(over={})=>{const id=seq++;return {_id:id,order:id,checkout_token:'synthetic-'+id,status:1,date:new Date().toISOString(),items:[{id:p._id,product_name:p.name,price:100,quantity:1}],total:100,paid:100,discount:0,tax:0,change:0,ref_number:'',customer:0,till:1,payment_type:'Cash',...over}};
test('security, checkout, stock, customer, settings and restore regression',async t=>{
 await server.ready;Module._load=oldLoad;base='http://127.0.0.1:'+process.env.PORT;
 try{
 await t.test('public credentials and unauthorized actions',async()=>{
   assert.equal((await get('/api/users/check','')).code,200);assert.equal((await get('/api/users/check','')).code,200);assert.equal(await db.users.countAsync({}),1);
   assert.equal((await get('/api/users/all','')).code,401);
   assert.equal((await post('/api/categories/category',{name:'Unauthorized'},'')).code,401);
   assert.equal((await req('GET','/api/users/all',undefined,'',{Origin:'https://example.com'})).code,403);
   assert.equal((await post('/api/users/login',{username:'admin',password:'invalid'},'')).data.auth,false);
   const login=(await post('/api/users/login',{username:'admin',password:'admin'},'')).data;
   assert(login.auth&&login.mustChangePassword);assert(!login.password);
   assert.equal((await get('/api/users/all',login.token)).code,403);
   const changed=await post('/api/users/password',{current:'admin',password:'SyntheticAdmin123',confirm:'SyntheticAdmin123'},login.token);assert.equal(changed.code,200);token=changed.data.token;
   assert.equal((await get('/api/users/all',login.token)).code,401);
   assert(!(await get('/api/users/all')).data[0].password);
 });
 await t.test('settings validation and persisted configuration',async()=>{
   assert.equal((await post('/api/settings/post',form(settings))).code,200);
   assert.equal((await get('/api/settings/get')).data.settings.store,settings.store);
   assert.equal((await post('/api/settings/post',form({...settings,percentage:'999'}))).code,400);
   assert.equal((await post('/api/settings/post',form({...settings,symbol:''}))).code,400);
 });
 await t.test('category unique IDs and name edits',async()=>{
   assert.equal((await post('/api/categories/category',{name:'Meds'})).code,200);
   assert.equal((await post('/api/categories/category',{name:'Other'})).code,200);
   const cats=(await get('/api/categories/all')).data;assert.equal(cats.length,2);assert.notEqual(cats[0]._id,cats[1]._id);cat=cats.find(c=>c.name==='Meds');
   assert.equal((await req('PUT','/api/categories/category',{id:cat._id,name:'Renamed'})).code,200);
 });
 await t.test('inventory preserves barcode, rejects duplicate/malformed, invalid quantity, price and image',async()=>{
   assert.equal((await post('/api/inventory/product',form({...product,category:String(cat._id)}))).code,200);
   p=(await get('/api/inventory/products')).data[0];assert.equal(p.barcode,'001234');
   assert.equal((await post('/api/inventory/product/sku',{skuCode:'001234'})).data._id,p._id);
   assert.equal((await post('/api/inventory/product/sku',{skuCode:'1234abc'})).code,400);
   assert.equal((await post('/api/inventory/product',form(product))).code,409);
   const upd={...product,id:String(p._id),category:String(cat._id)};
   for(const invalid of [{quantity:'-5'},{price:'bad'},{expirationDate:'not-a-date'},{cost:'-1'}])assert.equal((await post('/api/inventory/product',form({...upd,...invalid}))).code,400);
   const file=form(upd);file.append('imagename',new Blob(['not image'],{type:'image/png'}),'fake.png');assert.equal((await post('/api/inventory/product',file)).code,400);
   assert.equal((await post('/api/inventory/product',form({...upd,id:'999'}))).code,404);
   assert.equal((await req('DELETE','/api/categories/category/'+cat._id)).code,409);
   assert.equal((await post('/api/inventory/product',form({...upd,originalQuantity:'29'}))).code,409);
 });
 await t.test('customer IDs including numeric legacy, updates, deletes',async()=>{
   customer=(await post('/api/customers/customer',{name:'Synthetic Customer'})).data;
   assert.equal((await get('/api/customers/customer/'+customer._id)).data.name,'Synthetic Customer');
   assert.equal((await req('PUT','/api/customers/customer',{_id:customer._id,name:'Renamed Customer'})).code,200);
   assert.equal((await get('/api/customers/customer/'+customer._id)).data.name,'Renamed Customer');
   await db.customers.insertAsync({_id:12345,name:'Legacy'});
   assert.equal((await get('/api/customers/customer/12345')).code,200);
   assert.equal((await req('DELETE','/api/customers/customer/12345')).code,200);assert.equal((await get('/api/customers/customer/12345')).code,404);
 });
 await t.test('staff authentication, role revocation and password protection',async()=>{
   const create=await post('/api/users/post',{id:'',username:'syntheticstaff',fullname:'Synthetic Staff',password:'StaffPassword123',pass:'StaffPassword123',perm_products:'on'});assert.equal(create.code,200);staff=create.data;
   staffToken=(await post('/api/users/login',{username:'syntheticstaff',password:'StaffPassword123'},'')).data.token;
   assert.equal((await get('/api/users/all',staffToken)).code,403);
   assert.equal((await get('/api/by-date',staffToken)).code,403);
   assert.equal((await post('/api/categories/category',{name:'Denied'},staffToken)).code,403);
   assert.equal((await post('/api/users/post',{id:String(staff._id),username:'syntheticstaff',fullname:'Synthetic Staff',password:'',pass:''})).code,200);
   assert.equal((await db.users.findOneAsync({_id:staff._id})).perm_products,0);
   assert.equal((await post('/api/inventory/product',form({...product,id:String(p._id)}),staffToken)).code,403);
   assert.equal((await req('DELETE','/api/users/user/1')).code,409);
   assert.equal((await post('/api/users/post',{id:String(staff._id),username:'syntheticstaff',fullname:'Synthetic Staff',password:'DifferentPass123',pass:'notmatching'})).code,400);
 });
 let sale;
 await t.test('valid sale, price and expiry validation, retry and hold completion',async()=>{
   qty=Number((await db.inventory.findOneAsync({_id:p._id})).quantity);
   sale=tx();assert.equal((await post('/api/new',sale)).code,200);
   assert.equal((await post('/api/new',sale)).code,200);
   assert.equal(Number((await db.inventory.findOneAsync({_id:p._id})).quantity),qty-1);
   assert.equal((await post('/api/new',tx({total:1,paid:1}))).code,409);
   assert.equal((await post('/api/new',tx({paid:99}))).code,400);
   assert.equal((await post('/api/new',tx({date:'not-a-date'}))).code,400);
   assert.equal((await post('/api/new',tx({items:[{id:p._id,price:100,quantity:1000}],total:100000,paid:100000}))).code,409);
   await db.inventory.updateAsync({_id:p._id},{$set:{expirationDate:'01-Jan-2020'}},{});
   assert.equal((await post('/api/new',tx())).code,409);
   await db.inventory.updateAsync({_id:p._id},{$set:{expirationDate:'31-Dec-2035'}},{});
   assert.equal((await post('/api/delete',{orderId:sale._id})).code,409);
   assert.equal((await post('/api/new',tx({status:0,paid:''}))).code,400);
   let held=tx({status:0,paid:'',customer:{id:customer._id,name:'Untrusted'}});
   assert.equal((await post('/api/new',held)).code,200);
   assert.equal((await get('/api/customer-orders')).data[0].customer.name,'Renamed Customer');
   held={...held,status:1,paid:100,payment_type:'M-PESA',payment_info:'HOLDMPESA1',checkout_token:'complete-'+held._id};const heldResult=await req('PUT','/api/new',held);assert.equal(heldResult.code,200);assert.equal(heldResult.data.payment_type,'M-PESA');assert.equal(heldResult.data.payment_info,'HOLDMPESA1');
   assert.equal((await get('/api/customer-orders')).data.length,0);
 });
 await t.test('failed inventory movement is durable and recovered exactly once',async()=>{
   const before=Number((await db.inventory.findOneAsync({_id:p._id})).quantity),pending=tx(),decrement=inventory.decrementInventory;
   inventory.decrementInventory=async()=>{throw Error('Injected storage interruption')};
   try{assert.equal((await post('/api/new',pending)).code,500);assert.equal(await db.checkoutJournal.countAsync({}),1);assert.equal(await db.transactions.countAsync({_id:pending._id}),0)}finally{inventory.decrementInventory=decrement}
   assert.equal((await post('/api/new',pending)).code,200);
   assert.equal(await db.checkoutJournal.countAsync({}),0);assert.equal(Number((await db.inventory.findOneAsync({_id:p._id})).quantity),before-1);
   assert.equal((await post('/api/new',pending)).code,200);assert.equal(Number((await db.inventory.findOneAsync({_id:p._id})).quantity),before-1);
 });
 await t.test('failure after inventory deduction before ledger commit is replay-safe',async()=>{
   const before=Number((await db.inventory.findOneAsync({_id:p._id})).quantity),pending=tx(),insert=db.transactions.insertAsync;
   db.transactions.insertAsync=async()=>{throw Error('Injected failure after stock write')};
   try{assert.equal((await post('/api/new',pending)).code,500);assert.equal(await db.checkoutJournal.countAsync({}),1);assert.equal(Number((await db.inventory.findOneAsync({_id:p._id})).quantity),before-1)}finally{db.transactions.insertAsync=insert}
   assert.equal((await post('/api/new',pending)).code,200);
   assert.equal(Number((await db.inventory.findOneAsync({_id:p._id})).quantity),before-1);
   assert.equal(await db.transactions.countAsync({_id:pending._id}),1);
 });
 await t.test('refund, historical receipt settings, ledger and insights remain consistent',async()=>{
   const original=(await get('/api/'+sale._id)).data;assert.equal(original.receipt_settings.store,settings.store);
   assert.equal((await post('/api/settings/post',form({...settings,store:'Edited Store'}))).code,200);
   assert.equal((await get('/api/'+sale._id)).data.receipt_settings.store,settings.store);
   assert.equal((await post('/api/refund',{orderId:sale._id,reason:'Synthetic return'},staffToken)).code,403);
   assert.equal((await post('/api/refund',{orderId:sale._id,reason:'Synthetic return',restock:false})).code,200);
   assert.equal((await post('/api/refund',{orderId:sale._id,reason:'Duplicate'})).code,409);
   const ledger=(await get('/api/by-date?status=1')).data,dashboard=(await get('/analytics/dashboard')).data;
   assert.equal(Number(dashboard.summary.totalRevenue),ledger.reduce((s,r)=>s+Number(r.total),0));assert.equal(ledger.filter(r=>r.kind==='refund').length,1);
 });
 await t.test('M-PESA exact tender, optional reference, history and stock integrity',async()=>{
   const before=Number((await db.inventory.findOneAsync({_id:p._id})).quantity);
   const mpesa=tx({payment_type:'M-PESA',payment_info:' testmpesa01 '});
   for(const invalid of [{payment_type:'Card'},{paid:99},{paid:101},{payment_info:'1234'},{payment_info:'0712345678'},{payment_info:'test code'},{payment_info:'a'.repeat(33)}]){
     assert.equal((await post('/api/new',{...mpesa,...invalid})).code,400);
   }
   assert.equal(Number((await db.inventory.findOneAsync({_id:p._id})).quantity),before);
   const result=await post('/api/new',mpesa);assert.equal(result.code,200);assert.equal(result.data.payment_type,'M-PESA');
   assert.equal(result.data.payment_info,'TESTMPESA01');assert.equal(result.data.paid,'100.00');assert.equal(result.data.change,'0.00');
   assert.equal((await post('/api/new',mpesa)).code,200);assert.equal(Number((await db.inventory.findOneAsync({_id:p._id})).quantity),before-1);
   const optional=await post('/api/new',tx({payment_type:'M-PESA',payment_info:''}));assert.equal(optional.code,200);assert.equal(optional.data.payment_info,'');
   const cash=await post('/api/new',tx({paid:150,payment_info:'STALECODE1'}));assert.equal(cash.code,200);assert.equal(cash.data.payment_type,'Cash');assert.equal(cash.data.payment_info,'');assert.equal(cash.data.change,'50.00');
   const legacy={...result.data,_id:987654321,order:987654321,checkout_token:'legacy-card-retry',payment_type:'Card',payment_info:'OLD-REFERENCE'};
   for(const k of ['_gid','_origin','_ts','_seq','_src'])delete legacy[k];
   await db.transactions.insertAsync(legacy);
   assert.equal((await get('/api/'+legacy._id)).data.payment_type,'Card');
   assert.equal((await post('/api/new',legacy)).data.payment_type,'Card');
   assert.equal((await get('/api/'+legacy._id)).data.payment_info,'OLD-REFERENCE');
   const ledger=(await get('/api/by-date?status=1')).data;assert(ledger.some(t=>t.payment_type==='Card'));assert(ledger.some(t=>t.payment_type==='M-PESA'&&t.payment_info==='TESTMPESA01'));
   const dashboard=(await get('/analytics/dashboard')).data;assert.equal(Number(dashboard.summary.totalRevenue),ledger.reduce((sum,t)=>sum+Number(t.total),0));
   const refund=await post('/api/refund',{orderId:mpesa._id,reason:'Synthetic M-PESA refund',restock:false});assert.equal(refund.code,200);
   assert.equal((await get('/api/'+mpesa._id)).data.payment_type,'M-PESA');
   assert.equal((await get('/api/'+refund.data.id)).data.payment_type,'Refund');
 });
 await t.test('authenticated full backup and staged replacement of old files',async()=>{
   assert.equal((await post('/system/backup',{},'')).code,401);
   const result=await post('/system/backup',{});assert.equal(result.code,200);assert(result.data.includesUploads);
   const isolated=path.join(root,'restore-test');fs.mkdirSync(path.join(isolated,'server','databases'),{recursive:true});fs.mkdirSync(path.join(isolated,'uploads'));fs.writeFileSync(path.join(isolated,'uploads','stale.png'),'old');
   const stage=await backup.stageRestore(result.data.backupLocation,isolated);backup.scheduleRestore(stage,isolated);const previous=backup.applyPending(isolated);
   assert(fs.existsSync(path.join(previous,'uploads','stale.png')));assert(!fs.existsSync(path.join(isolated,'uploads','stale.png')));assert(fs.existsSync(path.join(isolated,'server','databases','transactions.db')));
 });
 await t.test('logout invalidates auth, forbidden reset and isolated reset backup',async()=>{
   assert.equal((await post('/api/users/logout',{},staffToken)).code,200);assert.equal((await get('/api/inventory/products',staffToken)).code,401);
   assert.equal((await post('/system/reset',{confirmation:'RESET_SYSTEM_CONFIRMED',password:'bad'})).code,403);
   assert.equal((await post('/system/reset',{confirmation:'RESET_SYSTEM_CONFIRMED',password:'SyntheticAdmin123'})).code,200);
   assert.equal(await db.inventory.countAsync({}),0);assert.equal(await db.users.countAsync({}),1);assert.equal((await get('/api/inventory/products')).code,401);
 });
 }finally{await require('../sync/service').stop();await server.close();fs.rmSync(root,{recursive:true,force:true});}
});

