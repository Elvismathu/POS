// Renderer unit test: run the actual Insights script with controlled AJAX and
// Chart objects; simulates late responses, close/reopen, empty periods, errors.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
test('Charts are recreated on reopen; stale requests cannot paint hidden panels',()=>{
  let chartCount=0,destroyed=0,active=new Set(),requests=[],els=new Map();
  const state={start:'2026-12-01',end:'2026-12-24',user:0,till:0,status:1};
  function element(id){if(!els.has(id))els.set(id,{id,v:'',textContent:'',shown:true,props:{},getContext(){return {id}}});return els.get(id);}
  function $(id){
    const e=element(id);
    return {stop(){return this},toggle(v){e.shown=v;return this},find(i){return $(i)},text(v){if(v===undefined)return e.textContent;e.textContent=v;return this},
      val(v){if(v===undefined)return e.v;e.v=v;return this},prop(k,v){String(id).split(",").forEach(i=>element(i).props[k]=v);return this},css(k,v){e.shown=v!=='none';return this},
      hide(){e.shown=false;return this},empty(){return this},html(){return this},append(){return this},on(){return this}};
  }
  $.get=(url,params)=>{let dones=[],fails=[],always=[];const r={url,params,done(fn){dones.push(fn);return this},fail(fn){fails.push(fn);return this},always(fn){always.push(fn);return this},abort(){this.reject('abort')},resolve(v){dones.forEach(f=>f(v));always.forEach(f=>f())},reject(s='error'){fails.forEach(f=>f({},s));always.forEach(f=>f())}};requests.push(r);return r};
  class Chart{constructor(ctx,config){assert(!active.has(ctx.id),'duplicate chart on canvas');active.add(ctx.id);this.id=ctx.id;this.config=config;chartCount++}destroy(){assert(active.delete(this.id));destroyed++}}
  const doc={getElementById:element,documentElement:{},body:{appendChild(){},removeChild(){}},createElement(tag){return {style:{},get value(){return this.innerHTML}}}};
  const window={Chart,POSReports:{base:()=>'',filters:()=>({...state}),setDates:(a,b)=>{state.start=a;state.end=b}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/js/analytics.js'),'utf8'),{window,document:doc,$,console,getComputedStyle:()=>({getPropertyValue:()=>''})});
  const A=window.Analytics;
  const data={summary:{totalRevenue:'100.00',totalProfit:null,totalItemsSold:1,totalTransactions:1,averageTransactionValue:'100.00',profitMargin:null},topProducts:{topByRevenue:[{name:'A',totalRevenue:100,totalQuantity:1,totalProfit:null,transactionCount:1}],topByQuantity:[{name:'A',totalQuantity:1}]},revenueOverTime:{data:[{period:'2026-12-24',revenue:100,profit:null}]},categoryPerformance:{categories:[{category:'Medicine',totalRevenue:100}]}};
  A.init();requests.at(-1).resolve({settings:{symbol:'KES'}});const stale=requests.at(-1);
  A.close(); A.init();requests.at(-1).resolve({settings:{symbol:'KES'}});requests.at(-1).resolve(data);
  assert.equal(chartCount,4);assert.equal(active.size,4);stale.resolve(data);assert.equal(chartCount,4);
  assert.equal(element('#analytics-total-profit').textContent,'—');assert.equal(element('#analytics-total-revenue').textContent,'KES100.00');
  A.close();assert.equal(active.size,0);assert.equal(destroyed,4);
  A.init();requests.at(-1).resolve({settings:{symbol:'KES'}});requests.at(-1).resolve(data);
  assert.equal(active.size,4);assert.equal(chartCount,8);
  A.loadAll();requests.at(-1).resolve({summary:{totalRevenue:0,totalProfit:0,totalItemsSold:0,totalTransactions:0,averageTransactionValue:0,profitMargin:0},topProducts:{topByRevenue:[],topByQuantity:[]},revenueOverTime:{data:[]},categoryPerformance:{categories:[]}});
  assert.equal(active.size,0);assert.equal(element('#empty-revenue').shown,true);assert.equal(element('#analytics-total-transactions').textContent,0);
  A.loadAll();requests.at(-1).reject();assert.match(element('#analytics-status-text').textContent,/Unable to load/);
  assert.equal(element('#analytics-export').props.disabled,true);A.close();
});
