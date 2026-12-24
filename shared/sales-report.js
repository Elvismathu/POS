// One definition of report periods, amounts and product totals, shared by the
// ledger and analytics. Numeric/string IDs and legacy ISO/Date values are supported.
'use strict';
const number = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const cents = v => Math.round(number(v) * 100);
const money = v => v / 100;
const localDay = (d = new Date()) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
function boundary(value, end) {
  if (!value) return null;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y,m,d] = s.split('-').map(Number);
    const date = new Date(y,m-1,d);
    if (localDay(date) !== s) throw new Error('Invalid report date');
    if (end) date.setHours(23,59,59,999);
    return date;
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid report date');
  return date;
}
function filters(q = {}) {
  const start = boundary(q.start || q.startDate, false);
  const end = boundary(q.end || q.endDate, true);
  if (start && end && start > end) throw new Error('Start date must be before end date');
  const status = q.status == null ? 1 : Number(q.status);
  if (![0,1].includes(status)) throw new Error('Invalid report status');
  return {start,end,status,user: String(q.user || 0),till: String(q.till || 0)};
}
function select(transactions, q) {
  const f = filters(q);
  return transactions.filter(tx => {
    const d = new Date(tx.date);
    return tx.date != null && Number.isFinite(d.getTime()) && Number(tx.status) === f.status &&
      (!f.start || d >= f.start) && (!f.end || d <= f.end) &&
      (f.user === '0' || String(tx.user_id) === f.user) &&
      (f.till === '0' || String(tx.till) === f.till);
  });
}
function period(d, group) {
  if (group === 'month') return localDay(d).slice(0,7);
  if (group === 'week') { d = new Date(d); d.setDate(d.getDate()-d.getDay()); }
  return localDay(d);
}
function buildReport(transactions, inventory = [], categories = [], groupBy = 'day', limit = 10) {
  const products = new Map(inventory.map(p => [String(p._id), p]));
  const names = new Map(categories.map(c => [String(c._id),c.name]));
  const stats = new Map(), cats = new Map(), periods = new Map();
  let revenue = 0, profit = 0, known = true, itemsSold = 0;
  const get = (map, key, initial) => {
    if (!map.has(key)) map.set(key, {...initial, totalQuantity:0,totalRevenue:0,totalProfit:0,transactionCount:0,known:true});
    return map.get(key);
  };
  for (const tx of transactions) {
    const total = cents(tx.total), tax = cents(tx.tax);
    revenue += total;
    const p = get(periods,period(new Date(tx.date),groupBy),{period:period(new Date(tx.date),groupBy)});
    p.totalRevenue += total; p.transactionCount++;
    const raw = Array.isArray(tx.items) ? tx.items : Array.isArray(tx.products) ? tx.products : [];
    const lines = raw.length ? raw : [{product_name:'Unitemized sale',quantity:0,price:0}];
    const weights = lines.map(i => Math.abs(cents(number(i.price)*number(i.quantity))));
    const base = weights.reduce((a,b)=>a+b,0);
    let running = 0, allocated = 0, allocatedTax = 0;
    const seen = new Set();
    lines.forEach((i,index) => {
      running += base ? weights[index] : 1;
      const fraction = running/(base || lines.length);
      const next = Math.round(total*fraction), nextTax = Math.round(tax*fraction);
      const amount = next-allocated, lineTax = nextTax-allocatedTax;
      allocated = next; allocatedTax = nextTax;
      const id = String(i.id ?? i._id ?? i.product_name ?? i.name ?? 'unknown');
      const inv = products.get(id) || {};
      const category = i.category_name || names.get(String(inv.category)) || 'Uncategorized';
      const name = i.product_name || i.name || inv.name || 'Unknown product';
      const qty = number(i.quantity);
      // No current-cost fallback: it silently changes historical profit.
      const hasCost = i.cost !== null && i.cost !== undefined && i.cost !== '' &&
        Number.isFinite(Number(i.cost)) && Number(i.cost) >= 0;
      const lineProfit = amount-lineTax-cents(qty*number(i.cost));
      const prod = get(stats,id,{id,name});
      const cat = get(cats,category,{category});
      for (const row of [prod,cat]) {
        row.totalQuantity += qty; row.totalRevenue += amount;
        row.totalProfit += lineProfit; row.known = row.known && hasCost;
      }
      if (!seen.has(id)) { prod.transactionCount++; seen.add(id); }
      p.totalQuantity += qty; p.totalProfit += lineProfit; p.known = p.known && hasCost;
      itemsSold += qty; profit += lineProfit; known = known && hasCost;
    });
  }
  const convert = ({known,...r}) => ({...r,totalRevenue:money(r.totalRevenue),totalProfit:known ? money(r.totalProfit) : null});
  const allProducts = [...stats.values()].map(convert);
  const top = key => allProducts.filter(p => p[key] !== null).slice().sort((a,b)=>b[key]-a[key]).slice(0,limit);
  const data = [...periods.values()].sort((a,b)=>a.period.localeCompare(b.period)).map(p=>({
    period:p.period,revenue:money(p.totalRevenue),profit:p.known?money(p.totalProfit):null,transactionCount:p.transactionCount,itemsSold:p.totalQuantity
  }));
  return {
    summary: {totalRevenue:money(revenue).toFixed(2),totalProfit:known?money(profit).toFixed(2):null,totalItemsSold:itemsSold,totalTransactions:transactions.length,
      averageTransactionValue:transactions.length?(money(revenue)/transactions.length).toFixed(2):'0.00',
      profitMargin:known?(revenue>0?(100*profit/revenue).toFixed(2):'0.00'):null},
    products:allProducts,
    topProducts:{topByRevenue:top('totalRevenue'),topByQuantity:top('totalQuantity'),topByProfit:top('totalProfit'),totalProducts:allProducts.length},
    revenueOverTime:{data,groupBy,totalRevenue:money(revenue),totalProfit:known?money(profit):null,totalTransactions:transactions.length},
    categoryPerformance:{categories:[...cats.values()].map(convert).sort((a,b)=>b.totalRevenue-a.totalRevenue),totalCategories:cats.size}
  };
}
module.exports = {localDay,boundary,filters,select,buildReport};
