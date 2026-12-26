# POS v1.6.5 release-candidate validation

**24 December 2026 — source release.** Reapplied the two earlier correction passes (v1.6.1 and v1.6.2) to the newly supplied POS-main-redesign (4).zip. This archive is a new source version; both previous archives and the original redesign remain unchanged. The redesign was verified against the previous base before porting the actual POS changes. All original visual artwork, styles, fonts, screenshots and icon library are retained. Only POS source files and POS build, test and release workflows are included. This patch replaces Card with M-PESA for new sales and keeps historical Card payments unchanged. It records manually verified incoming M-PESA payments; it neither initiates a transfer nor independently verifies the receipt with Safaricom. M-PESA receipt codes are optional and recorded for local reconciliation, not proof of payment. The original Link failure diagnostics are preserved in the secured session-authenticated implementation.

## Results

| Automated group | Passed | Failed |
|---|---:|---:|
| Utility tests | 18 | 0 |
| Report/workspace/chart regression tests | 4 | 0 |
| Real authenticated Express + NeDB integrity tests (including suite parent) | 14 | 0 |
| Packaged browser renderer smoke checks (simulated DOM and isolated HTTP server) | 24 | 0 |
| POS Link integration checks (two actual servers, real sockets) | 15 | 0 |
| Total | 75 | 0 |

All groups above were rerun against the merged v1.6.5 source. The expanded UI suite simulates closing and recreating the packaged renderer, restoring a draft with discount and report dates, checking the recorded M-PESA payment and optional receipt code against Ledger and Insights, and reopening the ledger after the completed checkout with an empty cart. The Link fixture explicitly uses the configured second till number and checks M-PESA method and receipt code replication. The API checks reject new Card sales and M-PESA underpayment/overpayment or invalid receipt codes; verify held-order completion, exact tender, optional receipt code, historical Card records, cash switch behavior, idempotency, stock, manual refund and ledger/Insights totals. Fault-injection tests intentionally produce an error log when storage is interrupted; these tests passed when the recovery journal restored consistent stock and sales. This suite contains numerous assertions and covers the prior audit's reported failure categories; it is not a claim of 100% coverage or a rerun of the previous exact 96 individual checks.

- Production registry scan: `npm audit --omit=dev` returned 0 known vulnerabilities (0 critical/high/moderate/low) against the updated production lockfile. This is a time-sensitive advisory result, not a security guarantee; development dependencies are not included.
- Asset build completed; generated browser bundle parses and runs with no observed renderer execution errors in the smoke test.
- Lockfile resolution: `npm ci --legacy-peer-deps --ignore-scripts --dry-run` passed.
- Native Electron startup was not validated for this source release; the preceding environment run was blocked by Chromium process-singleton socket and D-Bus restrictions. No Windows installer was built or run in this environment. No printer, barcode-scanner hardware, live M-PESA merchant account, or live pharmacy database was tested. Use the acceptance test below before live operation.

## Correction matrix

| Audit area | Correction |
|---|---|
| Refresh and navigation | Persist cashier/till-scoped cart, selected report dates, and section; recover committed checkout without repeating the sale. |
| Ledger and Insights | Shared date/cashier/till selection, authoritative paid-sales aggregation, deterministic chart lifecycle, stale-response protection, local chart library. |
| Link user interface | Preserve detailed failure messages; automatically rebuild the panel after recovery; stop new exchanges while disabled or paused. |
| Authentication and data exposure | Business API loopback-only, session token, roles, no password hash returned, default password replacement, logout/role changes enforced. |
| Multiple application processes | OS-level Electron single-instance lock. |
| Checkout interruption | Persistent journal, deterministic stock movement keys, inventory document mutation marker, startup/read recovery. Test failures both before stock movement and after it but before ledger commit. |
| Authoritative money | Validate catalogue price, integer quantity, discount, current tax configuration, tender, change, authenticated cashier, local till and server timestamp. |
| Product safety | Strict expiry parse and server rejection of invalid/expired medicines. Legacy bad data preserved and blocked until corrected. |
| Barcode | String storage, digit validation, duplicate and ambiguous lookup rejection; previously lost leading zeros are not invented. |
| Product/settings/image validation | Nonnegative values, valid categories, out-of-range VAT rejection, image MIME plus format signature/structure validation, stale quantity conflict. |
| Staff/customer | Explicit permission updates, current password for own-account password/username changes; matching confirmation, last administrator protection, customer stable ID reads/edits/deletes and directory. |
| Checkout/order UX | Exact M-PESA tender and optional receipt code, cash tender reset, literal matching on both held order searches, stable customer selection, confirmation before replacing draft. |
| Receipt/report | Backend receipt snapshot, correct gross subtotal, signed audited refund transactions, consistent net totals and negative-value chart support. |
| Backup/restore/reset | Admin-only full snapshot, checked ZIP, staged database validation, restore before DB load, retained prior data, pre-reset backup. |
| Electron and build | Node integration off, context isolation on, restricted IPC, no remote module, CSP restricted and no unsafe-eval; legacy HTML inline handlers remain permitted. Build/release workflows use matching version and tag. |
| Dependency advisories | Remove unused runtime modules; update remaining dependencies; replace ZIP creation library; pin patched query parser. |
| Help/updater | Implement local Help and accurately state automatic updates are unavailable until a trusted release feed is configured. Verified manual installer release path retained. |

## Deliberate boundaries

POS Link remains an encrypted peer replication system, not an offline cross-device inventory reservation service. Offline till conflicts require reconciliation. The old unencrypted central server/terminal option is disabled rather than carried forward insecurely. The refund UI records a full manual reversal with reason, but does not issue a payment provider refund or automatically put returned medicines back on the shelf. Existing sales are never rewritten to invent costs, dates, leading zeros, or original receipt settings. Backups are local sensitive ZIP archives, not encrypted portable key exports. User has to configure the till number per computer; backup restore clears potentially stale workspace drafts, not the restored sales database. Legacy user passwords are preserved except the default admin password must be changed.

## Windows acceptance checklist

1. Create a verified backup with the old version, close all POS processes, then start the new version separately. Verify existing staff, products, quantities, customers, historic sales and settings.
2. Sign in; if using the default administrator password, create the required new password. Configure currency, VAT and the correct local till number. Test staff restricted access and logout.
3. Create a draft; refresh and navigate Counter → Ledger → Insights → Counter. Verify the cart and report filters remain; confirm graphs reappear. Check a physical barcode scanner and printer.
4. Test cash, correct VAT/discount, M-PESA recording with a non-sensitive receipt code, holds, customer edits and a full refund on **test data**. Verify stock, ledger, receipt and Insights are consistent.
5. Back up test data, add another record, restore the backup while unlinked, restart, verify exact restored records and recovery folder. Do not restore or reset a live database merely for testing.
6. Pair test tills, transmit sales, disconnect/reconnect, verify stock and ledger reconciliation.
7. Build/run the Windows installer using `npm run dist:win` or the included release workflow. Verify an actual upgrade on a copy of the data.
