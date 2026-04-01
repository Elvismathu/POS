/**
 * Color Palette Switcher for POS
 * Manages switching between 20 different color themes
 */

(function() {
    'use strict';

    const PaletteManager = {
        // All available palettes
        palettes: [
            { id: 'medical-green', name: 'Medical Green', description: 'Classic pharmacy green (Default)' },
            { id: 'pinkrose-citron', name: 'Pink Rose & Citron', description: 'Vibrant pink with citrus accents' },
            { id: 'moss-mustard', name: 'Moss & Mustard', description: 'Natural earthy tones' },
            { id: 'orange-jet', name: 'Orange & Jet', description: 'Bold orange with deep contrast' },
            { id: 'persian-orange', name: 'Persian Orange', description: 'Warm terracotta with platinum' },
            { id: 'royal-blue', name: 'Royal Blue', description: 'Classic royal blue elegance' },
            { id: 'lakeblue-flame', name: 'Lake Blue & Flame', description: 'Cool blue with warm flame' },
            { id: 'olive-ecru', name: 'Olive & Ecru', description: 'Sophisticated olive tones' },
            { id: 'blackolive-pearl', name: 'Black Olive & Pearl', description: 'Dark elegance with soft lilac' }
        ],

        // Get current palette
        getCurrentPalette: function() {
            return localStorage.getItem('pos-palette') || 'medical-green';
        },

        // Set palette
        setPalette: function(paletteId) {
            localStorage.setItem('pos-palette', paletteId);
        },

        // Apply palette to document
        applyPalette: function(paletteId) {
            document.documentElement.setAttribute('data-palette', paletteId);
            
            // Dispatch event for other scripts
            const event = new CustomEvent('paletteChanged', {
                detail: { palette: paletteId }
            });
            document.dispatchEvent(event);
        },

        // Get palette info by ID
        getPaletteInfo: function(paletteId) {
            return this.palettes.find(p => p.id === paletteId);
        },

        // Initialize palette system
        init: function() {
            const savedPalette = this.getCurrentPalette();
            this.applyPalette(savedPalette);
            this.createPaletteSelector();
            this.attachEventListeners();
        },

        // Create palette selector UI
        createPaletteSelector: function() {
            // Check if selector already exists
            if (document.getElementById('palette-selector-modal')) {
                return;
            }

            const selectorHTML = `
                <div class="modal fade" id="palette-selector-modal" tabindex="-1" role="dialog">
                    <div class="modal-dialog modal-lg" role="document">
                        <div class="modal-content">
                            <div class="modal-header">
                                <button type="button" class="close" data-dismiss="modal">
                                    <span>&times;</span>
                                </button>
                                <h4 class="modal-title">
                                    <img src="assets/images/palette-icon.png" alt="Palette" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 8px;"> Choose Color Theme
                                </h4>
                            </div>
                            <div class="modal-body">
                                <p class="text-muted">Select a color palette to personalize your POS experience.</p>
                                <div id="palette-grid" class="row">
                                    ${this.generatePaletteCards()}
                                </div>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-default" data-dismiss="modal">Close</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Insert modal only (button already exists in HTML)
            document.body.insertAdjacentHTML('beforeend', selectorHTML);
        },

        // Generate palette selection cards
        generatePaletteCards: function() {
            const currentPalette = this.getCurrentPalette();
            
            return this.palettes.map(palette => `
                <div class="col-md-4 col-sm-6 palette-card-wrapper" style="margin-bottom: 20px;">
                    <div class="palette-card ${palette.id === currentPalette ? 'active' : ''}" 
                         data-palette="${palette.id}"
                         style="border: 2px solid ${palette.id === currentPalette ? '#5cb85c' : '#ddd'};
                                border-radius: 8px; padding: 15px; cursor: pointer;
                                transition: all 0.3s ease; background: white;">
                        <div class="palette-preview" data-palette-preview="${palette.id}">
                            ${this.generateColorSwatches(palette.id)}
                        </div>
                        <h5 style="margin-top: 10px; margin-bottom: 5px;">
                            ${palette.name}
                            ${palette.id === currentPalette ? '<i class="fa fa-check-circle text-success"></i>' : ''}
                        </h5>
                        <p class="text-muted" style="font-size: 12px; margin-bottom: 0;">
                            ${palette.description}
                        </p>
                    </div>
                </div>
            `).join('');
        },

        // Generate color swatches preview
        generateColorSwatches: function(paletteId) {
            return `
                <div style="display: flex; gap: 5px; height: 40px;">
                    <div class="color-swatch swatch-primary" style="flex: 1; border-radius: 4px;"></div>
                    <div class="color-swatch swatch-secondary" style="flex: 1; border-radius: 4px;"></div>
                    <div class="color-swatch swatch-accent" style="flex: 1; border-radius: 4px;"></div>
                    <div class="color-swatch swatch-danger" style="flex: 1; border-radius: 4px;"></div>
                </div>
            `;
        },

        // Attach event listeners
        attachEventListeners: function() {
            // Delegate click events to palette cards
            document.addEventListener('click', (e) => {
                const paletteCard = e.target.closest('.palette-card');
                if (paletteCard) {
                    const paletteId = paletteCard.getAttribute('data-palette');
                    this.selectPalette(paletteId);
                }
            });

            // Apply color swatches after modal is shown
            $(document).on('shown.bs.modal', '#palette-selector-modal', () => {
                this.updateColorSwatches();
            });
        },

        // Select a palette
        selectPalette: function(paletteId) {
            this.setPalette(paletteId);
            this.applyPalette(paletteId);
            this.updatePaletteCards();
            
            // Optional: Show notification
            this.showNotification(paletteId);
        },

        // Update palette card active states
        updatePaletteCards: function() {
            const currentPalette = this.getCurrentPalette();
            
            document.querySelectorAll('.palette-card').forEach(card => {
                const paletteId = card.getAttribute('data-palette');
                const isActive = paletteId === currentPalette;
                
                card.style.borderColor = isActive ? '#5cb85c' : '#ddd';
                
                // Update checkmark
                const checkmark = card.querySelector('.fa-check-circle');
                if (checkmark) {
                    checkmark.remove();
                }
                if (isActive) {
                    const h5 = card.querySelector('h5');
                    h5.innerHTML += ' <i class="fa fa-check-circle text-success"></i>';
                }
            });
        },

        // Update color swatches in preview
        updateColorSwatches: function() {
            // Create temporary element with each palette to get computed colors
            this.palettes.forEach(palette => {
                const tempDiv = document.createElement('div');
                tempDiv.setAttribute('data-palette', palette.id);
                tempDiv.style.display = 'none';
                document.body.appendChild(tempDiv);

                const computedStyle = getComputedStyle(tempDiv);
                const primary = computedStyle.getPropertyValue('--primary') || this.getDefaultColor(palette.id, 'primary');
                const secondary = computedStyle.getPropertyValue('--secondary') || this.getDefaultColor(palette.id, 'secondary');
                const accent = computedStyle.getPropertyValue('--accent') || this.getDefaultColor(palette.id, 'accent');
                const danger = computedStyle.getPropertyValue('--danger') || this.getDefaultColor(palette.id, 'danger');

                document.body.removeChild(tempDiv);

                // Apply colors to swatches
                const preview = document.querySelector(`[data-palette-preview="${palette.id}"]`);
                if (preview) {
                    const swatches = preview.querySelectorAll('.color-swatch');
                    if (swatches[0]) swatches[0].style.backgroundColor = primary;
                    if (swatches[1]) swatches[1].style.backgroundColor = secondary;
                    if (swatches[2]) swatches[2].style.backgroundColor = accent;
                    if (swatches[3]) swatches[3].style.backgroundColor = danger;
                }
            });
        },

        // Get default colors (fallback)
        getDefaultColor: function(paletteId, colorType) {
            const colorMap = {
                'medical-green': { primary: '#5cb85c', secondary: '#5bc0de', accent: '#f0ad4e', danger: '#d9534f' },
                'ocean-blue': { primary: '#3498db', secondary: '#1abc9c', accent: '#f39c12', danger: '#e74c3c' },
                // Add more as needed...
            };
            return colorMap[paletteId]?.[colorType] || '#5cb85c';
        },

        // Show notification
        showNotification: function(paletteId) {
            const palette = this.getPaletteInfo(paletteId);
            if (palette) {
                console.log(`Switched to ${palette.name} theme`);
                
                // If Notiflix is available
                if (typeof Notiflix !== 'undefined') {
                    Notiflix.Notify.success(`Theme changed to ${palette.name}`);
                }
            }
        }
    };

    // Initialize immediately to prevent flash
    const savedPalette = localStorage.getItem('pos-palette') || 'medical-green';
    document.documentElement.setAttribute('data-palette', savedPalette);

    // Initialize full system when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            PaletteManager.init();
        });
    } else {
        PaletteManager.init();
    }

    // Make globally available
    window.PaletteManager = PaletteManager;

    // Listen for storage events (cross-tab sync)
    window.addEventListener('storage', (e) => {
        if (e.key === 'pos-palette' && e.newValue) {
            PaletteManager.applyPalette(e.newValue);
        }
    });

})();

/**
 * Usage:
 * - Click the palette button (bottom-right) to open selector
 * - Click any palette card to switch themes
 * - Theme persists across sessions
 * - Programmatic access: window.PaletteManager.selectPalette('ocean-blue')
 */
