/**
 * Category "drawers": icon + colour for each category, the strip of drawer
 * chips above the shelf, the blister-style product tiles, and the icon picker
 * used when creating or editing a category.
 */
(function (root) {
  'use strict';
  const MI = root.MedIcons;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DEFAULT = { icon: 'cross', color: 'slate' };

  const D = {
    cats: [], products: [], active: '0',

    byId(id) {
      if (id == null || id === '' || id === '0' || id === 0) return null;
      return this.cats.find((c) => String(c._id) === String(id)) || null;
    },
    look(id) {
      const c = this.byId(id);
      return { icon: (c && c.icon && MI.byId[c.icon]) ? c.icon : DEFAULT.icon, color: (c && c.color && MI.TONES.includes(c.color)) ? c.color : DEFAULT.color, name: c ? c.name : '' };
    },
    ico(icon, tone, extra) {
      return '<span class="drawer-ico tone-' + tone + (extra ? ' ' + extra : '') + '">' + MI.svg(icon) + '</span>';
    },
    chip(cat) {
      const l = this.look(cat._id);
      return '<span class="cat-chip">' + this.ico(l.icon, l.color) + '<span>' + esc(cat.name) + '</span></span>';
    },
    catLabel(id) {
      const c = this.byId(id);
      if (!c) return '<span class="text-muted">None</span>';
      return this.chip(c);
    },

    /* ---------- product tile (a blister cell) ---------- */
    tile(item, o) {
      const l = this.look(item.category);
      const tracked = item.stock == 1;
      const q = Number(item.quantity) || 0, min = Number(item.minStock) || 0;
      let status = 'ok', pips = '';
      if (tracked) {
        const cap = Math.max(min * 3, 12);
        const on = q <= 0 ? 0 : Math.max(1, Math.ceil(8 * Math.min(1, q / cap)));
        status = q <= 0 ? 'out' : (q <= min ? 'low' : 'ok');
        for (let i = 0; i < 8; i++) pips += '<i' + (i < on ? ' class="on"' : '') + '></i>';
      }
      const media = o.customImg
        ? '<img src="' + esc(o.img) + '" alt="">'
        : MI.svg(l.icon);
      const chips = (o.expired ? '<span class="chip chip-bad">Expired</span>' : (o.daysLeft > 0 && o.daysLeft <= 30 ? '<span class="chip chip-warn">' + o.daysLeft + ' d left</span>' : ''));
      return '<div class="box blister tone-' + l.color + ' st-' + status + (o.expired ? ' is-expired' : '') + '" data-id="' + esc(item._id) + '" data-qty="' + q + '" data-stock="' + esc(item.stock) + '" data-cat="' + esc(item.category) + '" title="' + esc(item.name) + '">' +
        '<div class="cavity' + (o.customImg ? ' has-img' : '') + '">' + media + '</div>' +
        '<div class="b-body"><div class="name">' + esc(root.validator?root.validator.unescape(String(item.name||'')):item.name) + '</div>' +
        '<div class="b-meta"><span class="sku">' + esc(item.barcode || item._id) + '</span>' + chips + '</div></div>' +
        '<div class="b-foot"><b class="b-price">' + esc(o.price) + '</b>' +
        (tracked ? '<span class="pips" title="' + q + ' in stock">' + pips + '</span><span class="b-qty">' + q + '</span>' : '<span class="b-qty b-na">No count</span>') +
        '</div></div>';
    },

    /* ---------- drawer strip ---------- */
    render(cats, products) {
      if (cats) this.cats = cats;
      if (products) this.products = products;
      const counts = {};
      this.products.forEach((p) => { const k = String(p.category); counts[k] = (counts[k] || 0) + 1; });
      let h = '<button type="button" class="drawer' + (this.active === '0' ? ' active' : '') + '" data-cat="0" role="tab">' + this.ico('cross', 'slate') + '<span class="drawer-name">All</span><b>' + this.products.length + '</b></button>';
      this.cats.forEach((c) => {
        const l = this.look(c._id);
        h += '<button type="button" class="drawer tone-' + l.color + (String(this.active) === String(c._id) ? ' active' : '') + '" data-cat="' + esc(c._id) + '" role="tab">' + this.ico(l.icon, l.color) + '<span class="drawer-name">' + esc(c.name) + '</span><b>' + (counts[String(c._id)] || 0) + '</b></button>';
      });
      document.getElementById('drawer-strip').innerHTML = h;
    },

    /* ---------- icon picker (category form) ---------- */
    pick: { group: 'All', q: '' },
    init() {
      const $ = root.$;
      const self = this;
      if (self._init) return; self._init = true;

      $(document).on('click', '#drawer-strip .drawer', function () {
        self.active = String($(this).data('cat'));
        $('#drawer-strip .drawer').removeClass('active');
        $(this).addClass('active');
        $('#categories').val(self.active).trigger('change');
      });
      $(document).on('click', '.blister', function () {
        const el = $(this);
        el.addClass('pressed'); setTimeout(() => el.removeClass('pressed'), 180);
        $(this).addToCart(Number(el.data('id')), Number(el.data('qty')), Number(el.data('stock')));
      });

      // picker
      const $g = $('#pick-groups'), $grid = $('#pick-grid'), $tone = $('#tone-row');
      if (!$grid.length) return;
      $g.html(['All'].concat(MI.groups).map((g) => '<button type="button" class="grp' + (g === 'All' ? ' on' : '') + '" data-g="' + esc(g) + '">' + esc(g) + '</button>').join(''));
      $tone.html(MI.TONES.map((t) => '<button type="button" class="tone-dot tone-' + t + '" data-t="' + t + '" title="' + t + '"></button>').join(''));
      const draw = () => {
        const q = self.pick.q.trim().toLowerCase();
        const cur = $('#category_icon').val();
        const items = MI.list.filter((i) => (self.pick.group === 'All' || i.group === self.pick.group) && (!q || (i.label + ' ' + i.keys + ' ' + i.id).toLowerCase().includes(q)));
        $grid.html(items.length ? items.map((i) => '<button type="button" class="ic' + (i.id === cur ? ' on' : '') + '" data-id="' + i.id + '" title="' + esc(i.label) + '" role="option">' + MI.svg(i.id) + '<span>' + esc(i.label) + '</span></button>').join('') : '<p class="text-muted pick-none">No icon matches “' + esc(q) + '”.</p>');
      };
      const preview = () => {
        const icon = $('#category_icon').val() || DEFAULT.icon, tone = $('#category_color').val() || 'cobalt';
        $('#drawer-preview-ico').attr('class', 'drawer-ico tone-' + tone).html(MI.svg(icon));
        $('#drawer-preview-label').text(MI.label(icon));
        $tone.find('.tone-dot').removeClass('on').filter('[data-t="' + tone + '"]').addClass('on');
        $grid.find('.ic').removeClass('on').filter('[data-id="' + icon + '"]').addClass('on');
      };
      self.setPicker = (icon, color) => {
        $('#category_icon').val(MI.byId[icon] ? icon : DEFAULT.icon);
        $('#category_color').val(MI.TONES.includes(color) ? color : 'cobalt');
        self.pick = { group: 'All', q: '' }; $('#icon-search').val('');
        $g.find('.grp').removeClass('on').first().addClass('on');
        draw(); preview();
      };
      $g.on('click', '.grp', function () { self.pick.group = $(this).data('g'); $g.find('.grp').removeClass('on'); $(this).addClass('on'); draw(); preview(); });
      $('#icon-search').on('input', function () { self.pick.q = this.value; draw(); preview(); });
      $grid.on('click', '.ic', function () { $('#category_icon').val($(this).data('id')); preview(); });
      $tone.on('click', '.tone-dot', function () { $('#category_color').val($(this).data('t')); preview(); });
      $('#saveCategory').on('reset', () => setTimeout(() => self.setPicker('cross', 'cobalt'), 0));
      $('#newCategory').on('show.bs.modal', function () { if (!$('#category_id').val()) self.setPicker('cross', 'cobalt'); });
      self.setPicker('cross', 'cobalt');
    },
  };
  root.Drawers = D;
  document.addEventListener('DOMContentLoaded', function () { if (root.$) D.init(); });
})(window);
