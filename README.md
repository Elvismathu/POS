# POS v1.6.2 — Integrity and Security

Local Electron + Node.js pharmacy point of sale, with NeDB databases, receipt printing, inventory, Ledger, Insights and optional POS Link.

## Run on Windows
Install Node.js 20 or newer. Extract the archive and open a terminal in the directory containing `package.json`.

```bat
npm ci --legacy-peer-deps
npm start
```

On a **new** installation the initial account is `admin / admin`; the app requires you to replace that password with a new one before use. Existing users and records are preserved. Sign in again after closing the program (renderer refresh retains the active session). Enter store details and currency in Settings. No chess/Python/Flet runtime is used by POS.

## Update safely

1. Use the existing app's **File > Backup** to create a backup before installing, then close every POS window.
2. Extract this project separately, or copy its source into your POS repository including the hidden `.github` folder. Do not copy or delete your live databases.
3. Launch with the commands above. The application name and database path are unchanged: on Windows the database folder is normally `%APPDATA%\pos\server\databases`.
4. Use **View > Refresh** (or Ctrl+R) to verify that your active cart, quantities, discount, customer, open report section and date filters survive a renderer reload. Payment-entry fields are intentionally not restored; confirm payment from the actual receipt or recovered transaction.
5. If this is a multi-till installation, verify the **local till number** in Settings on each device and use POS Link. The old unauthenticated central network terminal mode is intentionally disabled.
6. Check existing legacy barcode duplicates and dates. New barcodes are stored as strings; previously stripped leading zeros cannot be guessed. Correct old ambiguous or invalid records manually.

### Build Windows installer

```bat
npm ci --legacy-peer-deps
npm run dist:win
```

The resulting installer should be `dist\POS-Setup-1.6.2.exe`. Alternatively run `BUILD.bat`. GitHub Actions supports tags such as `v1.6.2` using the Windows release workflow. Do not reuse an older tag.

## Reporting and checkout behavior

- Ledger and Insights share a local calendar date range, cashier and till filters. Insights includes **paid transactions only**; the unpaid ledger is a separate view. Apply dates in either view to change both.
- Revenue uses the recorded final sale total (including any tax and after discounts). Product and category totals allocate that same final amount proportionately across items, in cents. Profit uses revenue excluding collected tax minus recorded purchase cost. Profit is a gross estimate, not net operating profit.
- New sales record unit purchase cost and category at checkout. Enter purchase cost in the product editor when known. Legacy sales with missing historical cost show unavailable profit rather than false zero-cost margins; no historic cost is invented.
- Completed checkout clears the draft and held order reference. Held orders reduce inventory only upon payment. The app uses a durable checkout journal and stable stock movement IDs to recover interrupted sales without deducting stock twice. Backend calculates prices, discount, tax, exact payment and change; expired/invalid-expiry medicines cannot be sold.
- Dashboard requests are canceled/ignored when the Insights modal is closed. It reloads from a single sales snapshot upon reopening; an empty period shows zero totals and empty graph states.
- Factory reset is deliberately separate from refresh, requires administrator password and double confirmation, and is blocked while devices are linked. Back up before ever using it.

## Tests

```bat
npm run test:all
npm audit --omit=dev
npm run build:assets
```

See `POS-AUDIT.md` for verified results, limitations and a Windows acceptance checklist. Unrelated older chess source was retained; its conflicting workflows and Render configuration were archived under `legacy/chess-config` so a POS release does not build the wrong application.

## Security and recovery changes

- The business HTTP API now binds to loopback and requires a signed-in user and role permission. The POS Link encrypted peer listener remains separate. Admin password change is mandatory for default credentials; password hashes are never returned by the business user API.
- Electron uses an isolated renderer with Node integration disabled and a narrow preload bridge. The old central terminal mode and unconfigured automatic updater were removed/disabled; use POS Link and verified manual installer releases.
- Staff permissions are explicit and revocations take effect immediately server-side. The administrator cannot be deleted. Card payments are recorded, not transmitted to a terminal; only a non-sensitive reference may be stored.
- Checkout stock, receipt settings and money values are authoritative on the backend; interrupted operations recover before subsequent business operations. Do not manually open or edit live database files. Legacy records lacking original receipt settings or purchase cost are clearly marked/handled.
- Customer directory supports existing numeric and string IDs, edit and delete. Deletion and edits require store-management permissions; held customers cannot be deleted.
- Administrators can record a full manual refund from Ledger. The reversal is a separate signed transaction, with reason and original order reference. It does not move funds through a payment gateway and the UI deliberately does not replenish medicine stock, to avoid unsafe returns; inspect and adjust inventory separately.
- Backup includes database files, stock movements, deletion history, checkout journal and uploads. Restore validates the hash and staged files, closes the app and activates only on next startup. The prior active database/ uploads survive in a recovery folder. Disable Link and unlink peers before restoration/reset. The separate peer keys/configuration and browser drafts are not portable backup data. Protect ZIP files: they contain sensitive store records.
- Factory reset creates a pre-reset recovery backup and requires the administrator's current password.
- Do not treat offline linked stock as a reservation; connected devices may still have stale quantities if offline. Use online reconciliation and physical stock checks.
