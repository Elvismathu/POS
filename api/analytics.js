const app        = require('express')();
const bodyParser = require('body-parser');
const shared     = require('./db');   // shared Datastore instances

app.use(bodyParser.json());
module.exports = app;

// Use the shared instances so analytics always sees live data written
// by the transactions and inventory API routes (same in-memory store).
const transactionsDB = shared.transactions;
const inventoryDB    = shared.inventory;

/* ─── helpers ──────────────────────────────────────────────────────────────── */

/**
 * Build a nedb date-range query.
 * endDate is pushed to 23:59:59.999 of that day so same-day sales are included.
 */
function dateQuery(startDate, endDate) {
  if (!startDate || !endDate) return {};
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);
  return { date: { $gte: startDate.toJSON(), $lte: end.toJSON() } };
}

/**
 * Transactions are saved with items: cart where each cart item is:
 *   { id, product_name, sku, price, quantity }
 * Cost is NOT in the cart — fetch it from inventoryDB by product id.
 */
function buildCostMap(callback) {
  inventoryDB.find({}, function (err, products) {
    if (err || !products) return callback({});
    const map = {};
    products.forEach(function (p) {
      map[String(p._id)] = parseFloat(p.cost) || 0;
    });
    callback(map);
  });
}

/** Normalise a single cart item into a consistent shape. */
function normaliseItem(item, costMap) {
  const id       = String(item.id || item._id || '');
  const name     = item.product_name || item.name || 'Unknown';
  const quantity = parseInt(item.quantity)  || 0;
  const price    = parseFloat(item.price)   || 0;
  const cost     = parseFloat(item.cost)    || costMap[id] || 0;
  return { id, name, quantity, price, cost,
           revenue: quantity * price,
           profit:  quantity * (price - cost) };
}

/* ─── routes ───────────────────────────────────────────────────────────────── */

app.get('/', function (req, res) { res.send('Analytics API'); });

/* GET /analytics/summary */
app.get('/summary', function (req, res) {
  const startDate = req.query.startDate ? new Date(req.query.startDate) : null;
  const endDate   = req.query.endDate   ? new Date(req.query.endDate)   : null;
  const query     = Object.assign({ status: 1 }, dateQuery(startDate, endDate));

  buildCostMap(function (costMap) {
    transactionsDB.find(query, function (err, transactions) {
      if (err) return res.status(500).send({ error: 'Error fetching transactions' });

      let totalRevenue = 0, totalProfit = 0, totalItemsSold = 0;

      transactions.forEach(function (tx) {
        totalRevenue += parseFloat(tx.total) || 0;
        (tx.items || tx.products || []).forEach(function (item) {
          const n = normaliseItem(item, costMap);
          totalProfit    += n.profit;
          totalItemsSold += n.quantity;
        });
      });

      const totalTransactions = transactions.length;
      res.send({
        totalRevenue:           totalRevenue.toFixed(2),
        totalProfit:            totalProfit.toFixed(2),
        totalItemsSold,
        totalTransactions,
        averageTransactionValue: totalTransactions > 0
          ? (totalRevenue / totalTransactions).toFixed(2) : '0',
        profitMargin: totalRevenue > 0
          ? ((totalProfit / totalRevenue) * 100).toFixed(2) : '0',
        dateRange: {
          start: startDate ? startDate.toISOString() : null,
          end:   endDate   ? endDate.toISOString()   : null
        }
      });
    });
  });
});

/* GET /analytics/top-products */
app.get('/top-products', function (req, res) {
  const startDate = req.query.startDate ? new Date(req.query.startDate) : null;
  const endDate   = req.query.endDate   ? new Date(req.query.endDate)   : null;
  const limit     = parseInt(req.query.limit) || 10;
  const query     = Object.assign({ status: 1 }, dateQuery(startDate, endDate));

  buildCostMap(function (costMap) {
    transactionsDB.find(query, function (err, transactions) {
      if (err) return res.status(500).send({ error: 'Error fetching transactions' });

      const stats = {};

      transactions.forEach(function (tx) {
        (tx.items || tx.products || []).forEach(function (item) {
          const n = normaliseItem(item, costMap);
          if (!stats[n.id]) {
            stats[n.id] = {
              id: n.id, name: n.name,
              totalQuantity: 0, totalRevenue: 0, totalProfit: 0, transactionCount: 0
            };
          }
          stats[n.id].totalQuantity    += n.quantity;
          stats[n.id].totalRevenue     += n.revenue;
          stats[n.id].totalProfit      += n.profit;
          stats[n.id].transactionCount += 1;
        });
      });

      const arr = Object.values(stats);
      res.send({
        topByRevenue:  [...arr].sort((a,b)=>b.totalRevenue -a.totalRevenue).slice(0,limit),
        topByQuantity: [...arr].sort((a,b)=>b.totalQuantity-a.totalQuantity).slice(0,limit),
        topByProfit:   [...arr].sort((a,b)=>b.totalProfit  -a.totalProfit  ).slice(0,limit),
        totalProducts: arr.length,
        dateRange: {
          start: startDate ? startDate.toISOString() : null,
          end:   endDate   ? endDate.toISOString()   : null
        }
      });
    });
  });
});

/* GET /analytics/revenue-over-time */
app.get('/revenue-over-time', function (req, res) {
  const startDate = req.query.startDate ? new Date(req.query.startDate) : null;
  const endDate   = req.query.endDate   ? new Date(req.query.endDate)   : null;
  const groupBy   = req.query.groupBy || 'day';
  const query     = Object.assign({ status: 1 }, dateQuery(startDate, endDate));

  buildCostMap(function (costMap) {
    transactionsDB.find(query, function (err, transactions) {
      if (err) return res.status(500).send({ error: 'Error fetching transactions' });

      const periods = {};

      transactions.forEach(function (tx) {
        const d = new Date(tx.date);
        let key;
        if (groupBy === 'month') {
          key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
        } else if (groupBy === 'week') {
          const ws = new Date(d);
          ws.setDate(d.getDate() - d.getDay());
          key = ws.toISOString().split('T')[0];
        } else {
          key = d.toISOString().split('T')[0];
        }

        if (!periods[key]) {
          periods[key] = { period: key, revenue: 0, profit: 0, transactionCount: 0, itemsSold: 0 };
        }
        periods[key].revenue          += parseFloat(tx.total) || 0;
        periods[key].transactionCount += 1;

        (tx.items || tx.products || []).forEach(function (item) {
          const n = normaliseItem(item, costMap);
          periods[key].profit    += n.profit;
          periods[key].itemsSold += n.quantity;
        });
      });

      const data = Object.values(periods).sort((a,b)=>a.period.localeCompare(b.period));
      res.send({
        data,
        groupBy,
        totalRevenue:      data.reduce((s,i)=>s+i.revenue,0),
        totalProfit:       data.reduce((s,i)=>s+i.profit,0),
        totalTransactions: data.reduce((s,i)=>s+i.transactionCount,0)
      });
    });
  });
});

/* GET /analytics/category-performance */
app.get('/category-performance', function (req, res) {
  const startDate = req.query.startDate ? new Date(req.query.startDate) : null;
  const endDate   = req.query.endDate   ? new Date(req.query.endDate)   : null;
  const query     = Object.assign({ status: 1 }, dateQuery(startDate, endDate));

  // Build both cost map and category map from inventory in one pass
  inventoryDB.find({}, function (invErr, products) {
    if (invErr) return res.status(500).send({ error: 'Error fetching inventory' });

    const costMap     = {};
    const categoryMap = {};
    (products || []).forEach(function (p) {
      const id = String(p._id);
      costMap[id]     = parseFloat(p.cost) || 0;
      categoryMap[id] = p.category || 'Uncategorized';
    });

    transactionsDB.find(query, function (err, transactions) {
      if (err) return res.status(500).send({ error: 'Error fetching transactions' });

      const catStats = {};

      transactions.forEach(function (tx) {
        (tx.items || tx.products || []).forEach(function (item) {
          const n   = normaliseItem(item, costMap);
          const cat = categoryMap[n.id] || 'Uncategorized';

          if (!catStats[cat]) {
            catStats[cat] = { category: cat, totalQuantity: 0, totalRevenue: 0, totalProfit: 0 };
          }
          catStats[cat].totalQuantity += n.quantity;
          catStats[cat].totalRevenue  += n.revenue;
          catStats[cat].totalProfit   += n.profit;
        });
      });

      const categories = Object.values(catStats).sort((a,b)=>b.totalRevenue-a.totalRevenue);
      res.send({ categories, totalCategories: categories.length });
    });
  });
});
