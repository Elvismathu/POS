'use strict';
const app = require('express')();
const shared = require('./db');
const report = require('../shared/sales-report');
module.exports = app;
app.get('/', (req,res) => res.send('Analytics API'));

// Read each report from one transaction snapshot, so all KPIs, charts and
// product tables refer to the same sales even if checkout occurs meanwhile.
async function dashboard(req,res,field) {
  let query = {...req.query,status:1};
  try { report.filters(query); } catch(e) { return res.status(400).json({error:e.message}); }
  try {
    const [transactions,inventory,categories] = await Promise.all([
      shared.transactions.findAsync({}),shared.inventory.findAsync({}),shared.categories.findAsync({})
    ]);
    const group = ['day','week','month'].includes(query.groupBy) ? query.groupBy : 'day';
    const limit = Math.max(1,Math.min(100,parseInt(query.limit)||10));
    const result = report.buildReport(report.select(transactions,query),inventory,categories,group,limit);
    res.json(field ? result[field] : result);
  } catch(e) { console.error('[Analytics]',e); res.status(500).json({error:'Unable to load sales data'}); }
}
app.get('/dashboard',(req,res)=>dashboard(req,res));
app.get('/summary',(req,res)=>dashboard(req,res,'summary'));
app.get('/top-products',(req,res)=>dashboard(req,res,'topProducts'));
app.get('/revenue-over-time',(req,res)=>dashboard(req,res,'revenueOverTime'));
app.get('/category-performance',(req,res)=>dashboard(req,res,'categoryPerformance'));
