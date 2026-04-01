# Changelog

All notable changes to POS are documented here.

---

## [1.5.1] – 2026-03-28

### Added
- **Analytics Dashboard** – interactive charts for revenue, profit, top products, and category performance with date-range filtering. Currency symbol is read live from Settings.
- **System Reset** – "Reset & Renew System" button in Settings Danger Zone; clears all records (inventory, transactions, customers, categories, settings) and localStorage, restores default admin account.
- **One-click Windows build** – `BUILD.bat` script for building the installer without command-line knowledge.
- `electron-builder.yml` – NSIS setup wizard with desktop shortcut and uninstaller.

### Changed
- **Dark theme removed** – POS now runs in light mode only; any previously saved dark-theme preference is cleared automatically.
- **Theme toggle button** replaced with an Analytics launcher button (`fa-bar-chart` icon).
- GitHub Actions workflows updated to use `electron-builder` for all platforms.
- `.gitignore` cleaned up (was incorrectly excluding itself and LICENSE).
- `README.md` updated to reflect all new features.

### Fixed
- Reset API call used hardcoded port `4000`; now reads `process.env.PORT` set dynamically by Electron.
- Analytics JS used hardcoded `$`; now fetches currency symbol from `/api/settings/get` before rendering.
- Analytics modal HTML was never included in `index.html`; now injected at runtime via `$.get`.
- `Chart.js` was not loaded; added via CDN.
- Analytics charts now initialise on `shown.bs.modal` (not a click delay), preventing blank canvas renders.

---

## [1.5.0] – 2024-xx-xx

### Added
- Color palette switcher
- Network POS terminal mode
- Barcode scanning
- Expiry date alerts
- Low stock alerts

---

## [1.0.0] – Initial Release

- Standalone pharmacy point of sale
- Product, category, and customer management
- Receipt printing
- Staff accounts with permissions
