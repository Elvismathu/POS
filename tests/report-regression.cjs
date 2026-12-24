'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const report=require('../shared/sales-report');
process.env.TZ='Africa/Nairobi';
process.env.APPDATA=fs.mkdtempSync(path.join(os.tmpdir(),'pos-report-'));
process.env.APPNAME='pos-test';
const realNow=Date.now;
const db=require('../api/db');
const txApi=require('../api/transactions');
const analytics=require('../api/analytics');
const settingsApi=require('../api/settings');
const usersApi=require('../api/users');
const systemApi=require('../api/system');
function call(app,method,route,{body={},query={},params={}}={}) {
  if(app===txApi&&body.date&&Number.isFinite(new Date(body.date).getTime())){Date.now=()=>new Date(body.date).getTime();require('../sync/context').get().data.till=body.till||1}
  const handler=app._router.stack.find(s=>s.route && s.route.path===route && s.route.methods[method]).route.stack[0].handle;
  return new Promise((resolve,reject)=>{
    const res={code:200,status(n){this.code=n;return this},send(v){resolve({code:this.code,data:v})},json(v){this.send(v)},sendStatus(n){this.status(n).send()},end(){this.send()}};
    Promise.resolve(handler({body,query,params,user:{_id:body.user_id||1,fullname:'Cashier',perm_transactions:1}},res)).catch(reject);
  });
}
const t=(id,status,date,items,total=100,till=1,user=1)=>({_id:id,order:id,checkout_token:'token-'+id+'-'+status,status,date,items,total,paid:status===1?total:'',discount:0,tax:0,ref_number:status===0?'Test hold':'',customer:0,till,user_id:user,user:'Cashier',payment_type:'Cash'});
test('POS persistence, checkout, date/cashier/till reports and profit',async()=>{
  try{
    await require("../sync/replica").attach(db._internal().stores,"regression");
    const items=[{id:101,product_name:'Product A',price:100,quantity:1}];
    await db.categories.insertAsync({_id:9,name:'Medicines'});
    await db.inventory.insertAsync({_id:101, name:'Product A',category:'9',price:100,cost:40,quantity:30,stock:1,expirationDate:'31-Dec-2035'});
    await db.inventory.insertAsync({_id:102,name:'Unknown cost',category:'9',price:100,quantity:30,stock:1,expirationDate:'31-Dec-2035'});
    await db.settings.insertAsync({_id:1,settings:{store:'Test store',symbol:'KES'}});
    assert.equal((await call(usersApi,'get','/check')).code,200);
    assert.equal((await call(usersApi,'get','/check')).code,200);
    assert.equal(await db.users.countAsync({}),1);
    assert.equal((await call(systemApi,"post","/reset",{body:{confirmation:"RESET_SYSTEM_CONFIRMED"}})).code,403);
    const sale=t(1,1,'2026-12-23T21:00:00.000Z',items,90);
    sale.discount=10; sale.tax=0;
    assert.equal((await call(txApi,'post','/new',{body:sale})).code,200);
    assert.equal((await call(txApi,'post','/new',{body:sale})).code,200);
    assert.equal((await call(txApi,'post','/delete',{body:{orderId:1}})).code,409);
    assert.equal((await db.inventory.findOneAsync({_id:101})).quantity,29);
    const held=t(2,0,'2026-12-24T07:00:00.000Z',items);
    assert.equal((await call(txApi,'post','/new',{body:held})).code,200);
    assert.equal((await db.inventory.findOneAsync({_id:101})).quantity,29);
    const f={start:'2026-12-24',end:'2026-12-24',status:1,user:0,till:0};
    let ledger=(await call(txApi,'get','/by-date',{query:f})).data;
    let a=(await call(analytics,'get','/dashboard',{query:f})).data;
    assert.equal(ledger.length,1);
    assert.equal(a.summary.totalRevenue,'90.00');
    assert.equal(a.summary.totalProfit,'50.00');
    assert.equal(a.revenueOverTime.data[0].period,'2026-12-24');
    assert.equal(a.categoryPerformance.categories[0].category,'Medicines');
    assert.equal(a.topProducts.topByRevenue[0].totalRevenue,90);
    const completion=t(2,1,'2026-12-24T20:59:59.999Z',items,100,2,2);
    assert.equal((await call(txApi,'put','/new',{body:completion})).code,200);
    assert.equal((await call(txApi,'put','/new',{body:completion})).code,200);
    assert.equal((await db.inventory.findOneAsync({_id:101})).quantity,28);
    const late=t(3,1,'2026-12-24T21:00:00.000Z',items);
    assert.equal((await call(txApi,'post','/new',{body:late})).code,200);
    ledger=(await call(txApi,'get','/by-date',{query:f})).data;
    a=(await call(analytics,'get','/dashboard',{query:f})).data;
    assert.equal(ledger.length,2);
    assert.equal(a.summary.totalRevenue,'190.00');
    assert.equal(a.summary.totalTransactions,ledger.length);
    assert.equal(a.summary.totalItemsSold,2);
    assert.equal(a.revenueOverTime.totalRevenue,190);
    assert.equal(a.categoryPerformance.categories.reduce((s,p)=>s+p.totalRevenue,0),190);
    assert.equal((await call(analytics,'get','/dashboard',{query:{...f,user:2,till:2}})).data.summary.totalRevenue,'100.00');
    assert.equal((await call(analytics,'get','/dashboard',{query:{...f,user:99}})).data.summary.totalTransactions,0);
    assert.equal((await call(txApi,'get','/by-date',{query:{...f,start:'2026-12-25'}})).code,400);
    assert.equal((await call(txApi,'get','/:transactionId',{params:{transactionId:'1'}})).data._id,1);
    assert.equal((await call(txApi,'get','/:transactionId',{params:{transactionId:'999'}})).code,404);
    // Editing the purchase cost does not change previously recorded profit.
    await db.inventory.updateAsync({_id:101},{$set:{cost:99}},{});
    assert.equal((await call(analytics,'get','/dashboard',{query:f})).data.summary.totalProfit,'110.00');
    const unknown=t(4,1,'2026-12-24T12:00:00Z',[{id:102,product_name:'Unknown cost',quantity:1,price:100}]);
    assert.equal((await call(txApi,'post','/new',{body:unknown})).code,200);
    a=(await call(analytics,'get','/dashboard',{query:f})).data;
    assert.equal(a.summary.totalProfit,null);
    assert.equal(a.summary.totalRevenue,'290.00');
    // A fresh Node process opens the SAME datastore files; no renderer data required.
    const child=spawnSync(process.execPath,['-e',`const d=require('./api/db'); Promise.all([d.transactions.countAsync({}),d.settings.findOneAsync({_id:1}),d.inventory.findOneAsync({_id:101}),d.users.countAsync({})]).then(([count,s,i,u])=>console.log(JSON.stringify({count,store:s.settings.store,qty:i.quantity,users:u}))).catch(e=>{console.error(e);process.exitCode=1})`],{cwd:path.join(__dirname,'..'),env:process.env,encoding:'utf8'});
    assert.equal(child.status,0,child.stderr);
    assert.deepEqual(JSON.parse(child.stdout),{count:4,store:'Test store',qty:27,users:1});
    assert.equal((await call(settingsApi,'get','/get')).data.settings.store,'Test store');
  }finally { Date.now=realNow;fs.rmSync(process.env.APPDATA,{recursive:true,force:true}); }
});
test('Report allocates checkout total including discounts/tax exactly across products',()=>{
  const r=report.buildReport([{date:'2026-12-24T12:00Z',total:'10.01',tax:'0.31',items:[{id:1,quantity:1,price:4,cost:1},{id:2,quantity:1,price:5,cost:2}]}]);
  assert.equal(r.summary.totalRevenue,'10.01');
  assert.equal(r.summary.totalProfit,'6.70');
  assert.equal(Math.round(r.products.reduce((s,x)=>s+x.totalRevenue,0)*100),1001);
});
test('Workspace draft and filters survive reload, scoped by cashier and till',()=>{
  const W=require('../shared/workspace-state');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pos-workspace-')),file=path.join(dir,'workspace.json');
  const makeStore=()=>({get(k,d){const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
    return data[k]??d},set(k,v){const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};data[k]=v;fs.writeFileSync(file,JSON.stringify(data))}});
  try{
    const customer={_id:17},till={till:2};
    const draft={cart:[{id:101,quantity:3}],discount:'5',customer:'0',ref:'test',holdOrder:123,pendingSale:{id:123,token:'abc'}};
    W.patch(makeStore(),customer,till,{draft,section:'ledger'});
    W.patch(makeStore(),customer,till,{report:{start:'2026-12-24',end:'2026-12-24',user:17,till:2,status:1}});
    assert.deepEqual(W.read(makeStore(),customer,till).draft,draft);
    assert.equal(W.read(makeStore(),customer,till).section,'ledger');
    assert.equal(W.read(makeStore(),customer,till).report.start,'2026-12-24');
    assert.deepEqual(W.read(makeStore(),{_id:18},till),{});
    assert.deepEqual(W.read(makeStore(),customer,{till:3}),{});
    assert.equal(W.committed(draft.pendingSale,{_id:123,checkout_token:'abc'}),true);
    assert.equal(W.committed(draft.pendingSale,{_id:123,checkout_token:'old'}),false);
    W.patch(makeStore(),customer,till,{draft:null});
    assert.equal(W.read(makeStore(),customer,till).draft,null);
    assert.equal(W.read(makeStore(),customer,till).section,'ledger');
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
