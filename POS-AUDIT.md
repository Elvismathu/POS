# Historical POS 1.6.1 audit and verification

This records the first correction pass; the clean redesign v1.6.3 includes those corrections and the later integrity/security changes. See RELEASE-VALIDATION.md for current results.
Date: 24 December 2026. Source supplied: POS-main.zip (1.6.0).

## Findings and changes
| Finding | Resolution |
| --- | --- |
| Fresh renderer always initialized a blank cart and default navigation. | Save cart, held reference, discount, customer, report selection and section in Electron Store, scoped to cashier and terminal. Restore after settings, products and customers finish loading. Do not resubmit a confirmed checkout. |
| Settings fetch raced startup and could leave the shelf blank or reopen setup. | Wait for actual settings/user responses, distinguish no settings from request errors, and wait for the API server to listen. |
| Ledger used a different date range, could lose time boundaries and leave stale rows/counters on empty results. | Shared local calendar-day filters, central arithmetic, explicit zero and error states, cancellation of superseded requests. |
| Insights used independently fetched datasets and reinitialized hidden/destroyed canvases. | Single dashboard endpoint, local Chart.js module, modal lifecycle with request generation guard, explicit empty states, responsive chart containers. |
| Ledger product revenue multiplied aggregate quantity by the last selling price. Insights product/category revenue ignored checkout discounts/tax. | Allocate final recorded totals per line, in cents, preserving ledger total exactly; group by item identity. |
| Profit treated missing historical cost as zero or changed with current product cost. | New transaction cost snapshots and optional purchase-cost field. Missing historical cost shows unavailable; gross profit excludes collected tax. |
| Refresh during checkout could leave uncertain state or re-use a held order ID. | Persist checkout token, verify existing transaction on next startup, clear successful orders, serialize local checkout, and prevent duplicate stock deduction. |
| Completing a held order did not decrement stock; untracked stock could be decremented. | Apply stock changes only when a sale first becomes paid; wait for normal inventory updates before successful response. |
| All API requests shared a 100-request/15-minute cap, including routine polling and report loads. | Apply the limiter only to login. |
| Unlinking depended entirely on UDP discovery. | Preserve authenticated peer return address and use it to notify peer when unlinking. Stop new outgoing sync rounds when Link is disabled. |
| Destructive reset was not distinguished from refresh at API level. | Factory reset requires current admin password and explicit confirmation; no reset keyboard shortcut; block reset when linked. |
| POS repository contained chess test/release and web deployment workflows. | The v1.6.3 redesign already excludes those unrelated sources; only POS workflows are retained. |

## Automated verification
- `npm ci --legacy-peer-deps --ignore-scripts --dry-run`: lockfile consistency check passed.
- `npm test -- --runInBand`: 18/18 existing tests passed (three obsolete mock implementations corrected).
- `npm run test:report`: 4/4 regression suites passed, covering actual temporary NeDB data with replication attached, fresh-process persistence, date boundaries at midnight in Africa/Nairobi, cashier/till filters, hold-to-paid, idempotency, missing purchase cost, report totals, workspace storage, and chart open/close/stale response behavior (mocked DOM, AJAX and chart objects).
- `npm run test:link`: all 14 checks passed in a two-process socket integration test; stock, records, offline reconnection, restart, replay rejection and unlink.
- `npm run build:assets`: compiled CSS and JavaScript successfully.
- Syntax checks on edited JavaScript and generated bundle.

No user database was available or changed; all test transactions and databases used temporary directories.

## Manual Windows acceptance testing (before replacing live POS)
1. Back up existing data from File > Backup. Install/run 1.6.1 without deleting the existing database folder and verify product/customer/sales history remains.
2. Add two test products to an unpaid cart, change one quantity, select customer and discount, and choose View > Refresh. Confirm cart, quantities, customer and discount are retained, and no sale has been created. Close and reopen the application; check the same.
3. Complete a sale, confirm receipt and inventory, refresh and verify that the cart is empty and the transaction appears exactly once.
4. Hold an order, refresh, open the held order, pay it. Check inventory is deducted once and the sale appears in the Paid ledger.
5. Set Ledger to a single day, All cashiers and All tills. Open Insights and compare revenue, transaction count and items sold. Apply another date in Insights and verify Ledger reflects it when you return.
6. Close/open Insights repeatedly, change grouping, change dates to an empty period, then return to a non-empty period. Check all four charts and table. Verify PNG export.
7. Check a known purchase cost, verify historical profit stays stable when inventory cost later changes, and confirm old transactions with missing purchase cost are marked unavailable.
8. Test receipt printer, barcode scanner, product-image uploads, backup/restore and any real remote terminals on the intended Windows hardware.

## Limitations
The execution environment failed to launch an interactive Electron window (headless Linux device/network restrictions); the lifecycle checks are automated renderer-level tests, not an end-to-end Windows GUI test. Windows installer, printer, scanner, physical LAN and actual user database upgrade were not exercised. This release is not an independent security certification. The existing NeDB architecture has separate transaction and inventory files: local checkouts are serialized and normal retries are deduplicated, but a hard power loss between writes or a simultaneous offline oversale across separate terminals still needs a dedicated transactional storage/reconciliation design. Existing legacy network-terminal mode is not a managed public web service; keep the POS API on trusted devices/networks. Historical missing cost cannot be recovered automatically. The first release should be tested on a backed-up copy before live use.
