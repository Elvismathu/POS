# v1.6.5 — Cash and M-PESA

- Replace Card with M-PESA in new checkout and held-order completion; keep Cash and preserve all historic payment methods.
- Fill the exact sale amount for M-PESA; hide the cash keypad and clear the tender if switching back to Cash.
- Optional non-sensitive M-PESA receipt code, normalized and validated in UI and API, visible in receipts and the sales ledger.
- Manual recording only; no payment initiation, provider verification, automatic refund or duplicate-payment verification with a payment provider.
- Extend regression coverage for exact tender, historic Card records, receipts, discounts, stock, ledger, Insights and Link replication.

# v1.6.4 — POS-only source cleanup

- Retain only POS Windows build, regression test and release workflows.
- Remove obsolete documentation and installer exclusions for unrelated sources.
- Configure dependency updates for the npm project.
- Preserve all prior application functionality and fixes.

# v1.6.3 — Redesign integrity release

- Rebased both earlier persistence/reporting and integrity/security corrections on the original POS-only redesign.
- Preserved source artwork, fonts, colourways, redesigned screens, and README branding.
- Preserved detailed Link service errors and automatically restore the panel when connectivity returns.
- Expanded packaged-renderer regression coverage: reload drafts, restore dates, verify discounted sales against Insights and reopen ledger after checkout.
- Use a single npm lockfile and restored POS-only Windows build, release and test workflows.

# v1.6.2 — Integrity and Security
- Authenticated loopback API, server roles, forced default-password change, no hash disclosure, session invalidation.
- Checkout journal and idempotent stock movements; authoritative totals/expiry/till/cashier; receipt snapshots and manual full refund.
- Barcode integrity, strict inventory/settings validation, customer directory, payment references and literal order search.
- Isolated Electron renderer with restricted bridge, one application instance per database.
- Full backup and staged restore with retained previous data; reset recovery backup.
- Fixed release tag validation and introduced real HTTP and packaged renderer regression suites; upgraded/pruned production dependencies.

# Changelog

All notable changes to POS are documented here.

---

## [1.6.1] — 2026-12-24

- Preserve active cart and reporting filters during refresh; recover a committed checkout by token without duplicate submission.
- Align Ledger and Insights filters, totals, item and category calculations; handle no-sales and API-error states explicitly.
- Recreate charts after each modal opening and ignore stale responses; bundle Chart.js locally.
- Snapshot optional purchase cost, prevent repeat inventory deduction, await stock updates, and handle paid held orders.
- Rate-limit only login; load store settings before initializing the shelf and reports.
- Require an administrator password for factory reset, independent of refresh.
- Correct POS test/build workflows.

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
