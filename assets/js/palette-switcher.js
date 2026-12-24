/**
 * Colourways. Each one re-colours the whole app through CSS variables
 * (see [data-palette] blocks in assets/css/dispensary.css).
 */
(function () {
  'use strict';
  const KEY = 'pos-palette';
  const PaletteManager = {
    palettes: [
      { id: 'foil-cobalt', name: 'Foil & Cobalt', description: 'Cool silver foil, cobalt and coral. The default.' },
      { id: 'foil-teal', name: 'Foil & Teal', description: 'Clinical teal with a warm amber accent.' },
      { id: 'foil-violet', name: 'Foil & Violet', description: 'Violet with a bright pink capsule half.' },
      { id: 'rose-quartz', name: 'Rose Quartz', description: 'Soft rose canvas, deep raspberry accent.' },
      { id: 'mint-ward', name: 'Mint Ward', description: 'Pale ward green with a clear green accent.' },
      { id: 'night-shift', name: 'Night Shift', description: 'Dark and easy on the eyes for late hours.' },
    ],
    current() {
      const id=window.POSBridge.storage.get('palette','foil-cobalt');
      return this.palettes.some((p) => p.id === id) ? id : 'foil-cobalt';
    },
    apply(id) {
      document.documentElement.setAttribute('data-palette', id);
      document.dispatchEvent(new CustomEvent('paletteChanged', { detail: { palette: id } }));
    },
    cards() {
      const cur = this.current();
      return this.palettes.map((p) => `
        <div class="col-sm-6 col-md-4">
          <button type="button" class="pal-card${p.id === cur ? ' active' : ''}" data-palette="${p.id}">
            <span class="pal-swatch"><i class="s1"></i><i class="s2"></i><i class="s3"></i></span>
            <span class="pal-name">${p.name}${p.id === cur ? ' <i class="fa fa-check-circle"></i>' : ''}</span>
            <span class="pal-desc">${p.description}</span>
          </button>
        </div>`).join('');
    },
    build() {
      if (document.getElementById('palette-selector-modal')) return;
      document.body.insertAdjacentHTML('beforeend', `
        <div class="modal fade" id="palette-selector-modal" tabindex="-1" role="dialog">
          <div class="modal-dialog modal-lg" role="document"><div class="modal-content">
            <div class="modal-header"><button type="button" class="close" data-dismiss="modal"><span>&times;</span></button>
              <h4 class="modal-title">Colourway</h4><p class="modal-sub">Pick the look that suits your counter. It is saved on this computer.</p></div>
            <div class="modal-body"><div id="palette-grid" class="row">${this.cards()}</div></div>
          </div></div>
        </div>`);
    },
    init() {
      this.apply(this.current());
      this.build();
      const self = this;
      document.addEventListener('click', function (e) {
        const card = e.target.closest ? e.target.closest('.pal-card') : null;
        if (!card) return;
        const id = card.getAttribute('data-palette');
        window.POSBridge.storage.set('palette',id);
        self.apply(id);
        document.getElementById('palette-grid').innerHTML = self.cards();
      });
    },
  };
  window.PaletteManager = PaletteManager;
  // theme attribute is applied immediately (no flash), the modal once the DOM exists
  PaletteManager.apply(PaletteManager.current());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => PaletteManager.init());
  else PaletteManager.init();
})();
