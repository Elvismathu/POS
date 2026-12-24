/**
 * POS Analytics Dashboard
 */
(function () {
  'use strict';

  var Chart = window.Chart || (typeof require === 'function' ? require('chart.js/auto') : null);
  function base() { return window.POSReports.base(); }
  function setStatus(msg) {
    $('#analytics-status').stop(true,true).toggle(!!msg).find('#analytics-status-text').text(msg || '');
  }
  function showEmpty(id) { $('#' + id).css('display','flex'); }
  function hideEmpty(id) { $('#' + id).hide(); }

  var Analytics = {
    charts: {}, sym: '$', range: {start:null,end:null},
    generation: 0, request: null, active: false, _listenersAttached: false,
    init: function () {
      if (!window.POSReports) return;
      this.active = true;
      this.setupListeners();
      this.range.start = window.POSReports.filters().start;
      this.range.end = window.POSReports.filters().end;
      $('#analytics-start-date').val(this.range.start);
      $('#analytics-end-date').val(this.range.end);
      var self = this;
      var current = ++this.generation;
      setStatus('Loading analytics…');
      $.get(base() + '/api/settings/get').done(function (data) {
        if (current !== self.generation || !self.active) return;
        if (data && data.settings && data.settings.symbol) self.sym = self.plain(data.settings.symbol);
      }).always(function () { if (current === self.generation && self.active) self.loadAll(); });
    },
    destroyCharts: function () {
      Object.values(this.charts).forEach(function (chart) { if (chart) chart.destroy(); });
      this.charts = {};
    },
    close: function () {
      this.active = false; this.generation++;
      if (this.request) this.request.abort();
      this.destroyCharts();
      $('#analytics-refresh,#analytics-export').prop('disabled',false);
    },
    setupListeners: function () {
      if (this._listenersAttached) return;
      this._listenersAttached = true;
      var self = this;
      $(document)
        .on('click', '#analytics-apply-date', function () {
          var from = $('#analytics-start-date').val(), to = $('#analytics-end-date').val();
          if (!from || !to || from > to) { setStatus('Choose a valid start and end date.'); return; }
          try { window.POSReports.setDates(from,to); }
          catch(e) { setStatus(e.message); return; }
          self.range = {start:from,end:to}; self.loadAll();
        })
        .on('click', '#analytics-refresh', function () { self.loadAll(); })
        .on('click', '#analytics-export', function () { self.exportPNG(); })
        .on('change', '#revenue-group-by', function () { self.loadAll(); });
    },
    loadAll: function () {
      if (!this.active) return;
      var self = this, current = ++this.generation;
      if (this.request) this.request.abort();
      this.destroyCharts();
      $(".analytics-chart-empty").hide();
      setStatus('Loading analytics…');
      $('#analytics-refresh,#analytics-export').prop('disabled',true);
      $('.analytics-kpi-value').text('—');
      $('#top-products-table tbody').empty();
      var f = window.POSReports.filters();
      $('#analytics-scope').text('Paid sales only · ' + (String(f.user)==='0'?'All cashiers':'Cashier '+f.user) + ' · ' + (String(f.till)==='0'?'All tills':'Till '+f.till) + ' · Date filters shared with Ledger.');
      this.request = $.get(base()+'/analytics/dashboard',{
        start:this.range.start,end:this.range.end,user:f.user,till:f.till,groupBy:$('#revenue-group-by').val() || 'day'
      }).done(function(d) {
        if (!self.active || current !== self.generation) return;
        try {
          if (!Chart) throw new Error('Chart library unavailable');
          var v = d.summary, m = function(value) {return value == null ? '—' : self.sym + Number(value).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});};
          $('#analytics-total-revenue').text(m(v.totalRevenue));
          $('#analytics-total-profit').text(m(v.totalProfit));
          $('#analytics-total-items').text(v.totalItemsSold);
          $('#analytics-total-transactions').text(v.totalTransactions);
          $('#analytics-avg-transaction').text(m(v.averageTransactionValue));
          $('#analytics-profit-margin').text(v.profitMargin == null ? '—' : Number(v.profitMargin).toFixed(1)+'%');
          self.drawBar('topProductsRevenueChart','empty-revenue',d.topProducts.topByRevenue,'revenue');
          self.drawBar('topProductsQuantityChart','empty-quantity',d.topProducts.topByQuantity,'quantity');
          self.updateTable(d.topProducts.topByRevenue);
          self.drawLine(d.revenueOverTime.data);
          self.drawDoughnut(d.categoryPerformance.categories);
          setStatus(v.totalProfit == null ? 'Profit is unavailable for sales without a recorded purchase cost.' : null);
          $('#analytics-export').prop('disabled',false);
        } catch(e) { console.error('[Analytics] render failed',e); self.destroyCharts(); setStatus('Unable to render charts. Use Refresh to retry.'); }
      }).fail(function(xhr,status) {
        if (status === 'abort' || !self.active || current !== self.generation) return;
        setStatus('Unable to load sales data. Use Refresh to retry.');
      }).always(function() {
        if (self.active && current === self.generation) $('#analytics-refresh').prop('disabled',false);
      });
    },

    // Colours follow the active colourway (CSS variables in dispensary.css).
    theme: function () {
      var cs = getComputedStyle(document.documentElement);
      var v = function (n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; };
      var tone = function (name, d) {
        var el = document.createElement('i'); el.className = 'tone-' + name; el.style.display = 'none';
        document.body.appendChild(el);
        var c = getComputedStyle(el).getPropertyValue('--tone').trim() || d;
        document.body.removeChild(el); return c;
      };
      return { accent: v('--accent', '#2b3cf0'), accent2: v('--accent-2', '#f2564a'),
        series: [tone('cobalt', '#2b3cf0'), tone('coral', '#e2483b'), tone('mint', '#0f9a77'), tone('amber', '#c98400'), tone('violet', '#6d3fe0'), tone('teal', '#0d8a9c'), tone('rose', '#d62d6c'), tone('slate', '#566079')] };
    },
    withAlpha: function (c, a) {
      var m = /^#?([0-9a-f]{6})$/i.exec(c);
      if (!m) return c;
      var n = parseInt(m[1], 16);
      return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    },
    plain: function (s) { var x = document.createElement('textarea'); x.innerHTML = s; return x.value; },

    drawBar: function (canvasId, emptyId, data, metric) {
      var sym = this.sym, canvas = document.getElementById(canvasId);
      if (!canvas) return;
      if (this.charts[canvasId]) { this.charts[canvasId].destroy(); delete this.charts[canvasId]; }
      if (!data || !data.length) { showEmpty(emptyId); return; }
      hideEmpty(emptyId);
      var labels = data.map(function (i) {
        var nm = Analytics.plain(i.name);
        return nm.length > 18 ? nm.substring(0,18)+'…' : nm;
      });
      var th = Analytics.theme();
      var values, label, bg, border;
      if (metric === 'revenue') {
        values = data.map(function (i) { return +i.totalRevenue.toFixed(2); });
        label = 'Revenue (' + sym + ')'; bg = Analytics.withAlpha(th.accent, 0.82); border = th.accent;
      } else {
        values = data.map(function (i) { return i.totalQuantity; });
        label = 'Units Sold'; bg = Analytics.withAlpha(th.accent2, 0.82); border = th.accent2;
      }
      this.charts[canvasId] = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: { labels: labels, datasets: [{ label: label, data: values,
          backgroundColor: bg, borderColor: border, borderWidth: 1, borderRadius: 4 }] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: function (c) {
              return metric === 'quantity' ? 'Units: '+c.parsed.y : sym+c.parsed.y.toLocaleString();
            }}}
          },
          scales: {
            x: { grid: { display: false }, ticks: { font: { size: 11 } } },
            y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,.05)' },
              ticks: { font: { size: 11 }, callback: function (v) {
                return metric === 'quantity' ? v : sym+v.toLocaleString();
              }}}
          }
        }
      });
    },

    updateTable: function (products) {
      var sym = this.sym, tbody = $('#top-products-table tbody'), selfName = this.plain;
      tbody.empty();
      if (!products || !products.length) {
        tbody.html('<tr><td colspan="6" class="text-center text-muted" style="padding:20px;">No sales data for this period.</td></tr>');
        return;
      }
      products.forEach(function (p, i) {
        var tr = $('<tr>');
        [i+1, selfName(p.name),p.totalQuantity,sym+p.totalRevenue.toFixed(2),p.totalProfit == null ? '—' : sym+p.totalProfit.toFixed(2),p.transactionCount].forEach(function(v){tr.append($('<td>').text(v));});
        tbody.append(tr);
      });
    },

    drawLine: function (data) {
      var sym = this.sym, canvas = document.getElementById('revenueOverTimeChart');
      if (!canvas) return;
      if (this.charts.revenueOverTimeChart) { this.charts.revenueOverTimeChart.destroy(); delete this.charts.revenueOverTimeChart; }
      if (!data || !data.length) { showEmpty('empty-revenue-time'); return; }
      hideEmpty('empty-revenue-time');
      this.charts['revenueOverTimeChart'] = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
          labels: data.map(function (i) { return i.period; }),
          datasets: [
            { label: 'Revenue ('+sym+')', data: data.map(function(i){return +i.revenue.toFixed(2);}),
              borderColor:Analytics.theme().accent, backgroundColor:Analytics.withAlpha(Analytics.theme().accent, 0.12),
              fill:true, tension:0.4, pointRadius:3 },
            { label: 'Profit ('+sym+')',  data: data.map(function(i){return i.profit == null ? null : +i.profit.toFixed(2);}),
              borderColor:Analytics.theme().accent2, backgroundColor:Analytics.withAlpha(Analytics.theme().accent2, 0.10),
              fill:true, tension:0.4, pointRadius:3 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          plugins: {
            legend: { position:'top', labels:{ font:{size:12} } },
            tooltip: { callbacks: { label: function(c) {
              return (c.dataset.label||'')+': '+(c.parsed.y == null ? 'Unavailable' : sym+c.parsed.y.toLocaleString());
            }}}
          },
          scales: {
            x: { grid:{display:false}, ticks:{font:{size:11}} },
            y: { beginAtZero:true, grid:{color:'rgba(0,0,0,.05)'},
              ticks:{font:{size:11}, callback:function(v){return sym+v.toLocaleString();}} }
          }
        }
      });
    },

    drawDoughnut: function (categories) {
      var sym = this.sym, canvas = document.getElementById('categoryPerformanceChart');
      if (!canvas) return;
      if (this.charts.categoryPerformanceChart) { this.charts.categoryPerformanceChart.destroy(); delete this.charts.categoryPerformanceChart; }
      if (!categories || !categories.length) { showEmpty('empty-category'); return; }
      hideEmpty('empty-category');
      var palette = Analytics.theme().series.map(function (c) { return Analytics.withAlpha(c, 0.85); });
      if(categories.some(c=>c.totalRevenue<0)){
        this.charts.categoryPerformanceChart=new Chart(canvas.getContext('2d'),{type:'bar',data:{labels:categories.map(c=>c.category),datasets:[{label:'Net revenue',data:categories.map(c=>c.totalRevenue),backgroundColor:categories.map((_,i)=>palette[i%palette.length])}]},options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{display:false}}}});
        return;
      }
      if(categories.every(c=>Number(c.totalRevenue)===0)){showEmpty('empty-category');return;}
      this.charts['categoryPerformanceChart'] = new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: categories.map(function(c){return c.category;}),
          datasets: [{ data: categories.map(function(c){return +c.totalRevenue.toFixed(2);}),
            backgroundColor: categories.map(function(_,i){return palette[i%palette.length];}),
            borderWidth:2, borderColor:'#fff' }]
        },
        options: {
          responsive:true, maintainAspectRatio:false, animation:false, cutout:'60%',
          plugins: {
            legend: { position:'bottom', labels:{font:{size:11},boxWidth:12} },
            tooltip: { callbacks: { label: function(c) {
              var total=c.dataset.data.reduce(function(a,b){return+a+ +b;},0);
              return (c.label||'')+': '+sym+parseFloat(c.parsed).toLocaleString()+
                     ' ('+((c.parsed/total)*100).toFixed(1)+'%)';
            }}}
          }
        }
      });
    },

    exportPNG: function () {
      var self = this;

      // ── layout constants ───────────────────────────────────────────────────
      var PAD    = 28;   // outer padding
      var GAP    = 16;   // gap between sections
      var W      = 1200; // total canvas width
      var HEADER = 70;   // title + subtitle row height
      var KPI_H  = 90;   // KPI summary strip height
      var ROW1_H = 300;  // top-products row height
      var ROW2_H = 320;  // revenue-over-time + category row height

      var totalH = PAD + HEADER + GAP + KPI_H + GAP + ROW1_H + GAP + ROW2_H + PAD;

      var out = document.createElement('canvas');
      out.width  = W;
      out.height = totalH;
      var ctx = out.getContext('2d');

      // ── background ─────────────────────────────────────────────────────────
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--foil').trim() || '#f0f2f5';
      ctx.fillRect(0, 0, W, totalH);

      // ── helpers ────────────────────────────────────────────────────────────
      function roundRect(x, y, w, h, r, fill) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y); ctx.arcTo(x+w, y,   x+w, y+r,   r);
        ctx.lineTo(x + w, y + h - r); ctx.arcTo(x+w, y+h, x+w-r, y+h, r);
        ctx.lineTo(x + r, y + h); ctx.arcTo(x,   y+h, x,   y+h-r, r);
        ctx.lineTo(x, y + r); ctx.arcTo(x, y, x+r, y, r);
        ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
      }

      function text(str, x, y, font, color, align) {
        ctx.font = font; ctx.fillStyle = color;
        ctx.textAlign = align || 'left';
        ctx.fillText(str, x, y);
      }

      // ── title bar ──────────────────────────────────────────────────────────
      // Get CSS --primary (app green) - fall back to #5cb85c
      var primary = Analytics.theme().accent;
      try {
        var p = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
        if (p) primary = p;
      } catch(e) {}

      roundRect(0, 0, W, HEADER + PAD, 0, primary);
      text('POS Sales Analytics', PAD, 36, 'bold 22px sans-serif', '#fff');

      var dateLabel = 'Period: ' + this.range.start + ' → ' + this.range.end;
      text(dateLabel, PAD, 58, '13px sans-serif', 'rgba(255,255,255,0.85)');

      var now = new Date().toLocaleString();
      text('Exported: ' + now, W - PAD, 58, '12px sans-serif', 'rgba(255,255,255,0.75)', 'right');

      // ── KPI strip ──────────────────────────────────────────────────────────
      var kpiTop = PAD + HEADER + GAP;
      var th0 = Analytics.theme().series;
      var kpis = [
        { id: 'analytics-total-revenue',      label: 'Total Revenue',   accent: th0[0] },
        { id: 'analytics-total-profit',        label: 'Total Profit',    accent: th0[5] },
        { id: 'analytics-total-items',         label: 'Items Sold',      accent: th0[1] },
        { id: 'analytics-total-transactions',  label: 'Transactions',    accent: th0[3] },
        { id: 'analytics-avg-transaction',     label: 'Avg Transaction', accent: th0[4] },
        { id: 'analytics-profit-margin',       label: 'Profit Margin',   accent: th0[6] }
      ];
      var kpiW   = Math.floor((W - PAD*2 - GAP*5) / 6);
      kpis.forEach(function (k, i) {
        var kx = PAD + i * (kpiW + GAP);
        roundRect(kx, kpiTop, kpiW, KPI_H, 7, '#fff');
        // accent left bar
        ctx.fillStyle = k.accent;
        ctx.beginPath();
        ctx.moveTo(kx+7, kpiTop); ctx.lineTo(kx+7, kpiTop+KPI_H);
        ctx.lineTo(kx, kpiTop+KPI_H); ctx.arcTo(kx, kpiTop, kx+7, kpiTop, 7);
        ctx.closePath(); ctx.fill();
        // value
        var val = (document.getElementById(k.id) || {}).textContent || '—';
        text(val,   kx+18, kpiTop+40, 'bold 16px sans-serif', '#222');
        text(k.label, kx+18, kpiTop+62, '11px sans-serif', '#888');
      });

      // ── chart row helper ────────────────────────────────────────────────────
      function drawChartCell(srcId, title, cx, cy, cw, ch) {
        roundRect(cx, cy, cw, ch, 7, '#fff');
        // card title strip
        ctx.fillStyle = '#fafafa';
        ctx.fillRect(cx, cy, cw, 28);
        ctx.strokeStyle = '#f0f0f0'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, cy+28); ctx.lineTo(cx+cw, cy+28); ctx.stroke();
        text(title, cx+10, cy+19, 'bold 12px sans-serif', '#444');

        var src = document.getElementById(srcId);
        if (self.charts[srcId] && src && src.width > 0 && src.height > 0) {
          try { ctx.drawImage(src, cx+6, cy+34, cw-12, ch-40); }
          catch(e) {}
        } else {
          text('No data', cx + cw/2, cy + ch/2, '12px sans-serif', '#bbb', 'center');
        }
      }

      // ── row 1: top products (side by side) ─────────────────────────────────
      var row1Top = kpiTop + KPI_H + GAP;
      var halfW   = Math.floor((W - PAD*2 - GAP) / 2);
      drawChartCell('topProductsRevenueChart',  'Top Products by Revenue',
                    PAD,          row1Top, halfW, ROW1_H);
      drawChartCell('topProductsQuantityChart', 'Top Products by Quantity',
                    PAD+halfW+GAP, row1Top, halfW, ROW1_H);

      // ── row 2: revenue over time (3/4) + category (1/4) ───────────────────
      var row2Top = row1Top + ROW1_H + GAP;
      var wideW   = Math.floor((W - PAD*2 - GAP) * 0.72);
      var narrowW = W - PAD*2 - GAP - wideW;
      drawChartCell('revenueOverTimeChart',     'Revenue & Profit Over Time',
                    PAD,          row2Top, wideW,   ROW2_H);
      drawChartCell('categoryPerformanceChart', 'Sales by Category',
                    PAD+wideW+GAP, row2Top, narrowW, ROW2_H);

      // ── download ───────────────────────────────────────────────────────────
      var a = document.createElement('a');
      a.download = 'pos-analytics-' + self.range.start + '_' + self.range.end + '.png';
      a.href = out.toDataURL('image/png');
      document.body.appendChild(a); a.click(); document.body.removeChild(a);

      setStatus('Analytics report exported as a single PNG.');

    }
  };

  window.Analytics = Analytics;
  // No document.ready listener here — listeners are attached in setupListeners()
  // which is called from init(), which is triggered by shown.bs.modal in index.html

})();
