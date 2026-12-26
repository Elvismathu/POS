# POS – Quick Reference

A handy one-page reference for everyday use.

---

## Default Login

| Field | Value |
|---|---|
| Username | `admin` |
| Password | `admin` |

> Fresh installations require a new administrator password upon first login.

---

## Toolbar Buttons

| Button | Action |
|---|---|
| ⚙ (gear) | Open Settings |
| 📊 (bar chart) | Open Analytics Dashboard |
| 🎨 (palette) | Change colour theme |
| Transactions | View transaction history |
| Point of Sale | Switch to the POS screen |
| Users | Manage staff accounts |
| Orders | View customer orders |
| Log out | Sign out of the current session |

---

## Point of Sale

| Action | How |
|---|---|
| Add a product | Scan barcode or search by name |
| Remove an item | Click the × next to it in the cart |
| Change quantity | Edit the quantity field in the cart |
| Hold an order | Click **Hold** — resume it later from the Orders button |
| Process payment | Click **Pay**, select Cash or M-PESA, verify funds received, click **Confirm**. M-PESA uses the exact total; optionally enter the receipt code. |
| Refund | Open a paid sale from Ledger and record a full refund with reason; no automatic payment refund or stock return |
| Print receipt | Automatically prompted after payment |

---

**M-PESA:** The cashier must check the merchant account for the received payment. POS does not initiate or verify it. Do not enter any PIN or phone number in the receipt-code field. Older Card sales remain in history.

## Analytics Dashboard

| Control | Description |
|---|---|
| Start Date / End Date | Filter data to a date range |
| Apply Filter | Reload charts for the selected range |
| Refresh | Re-fetch data and reload the dashboard |
| Group By (Revenue chart) | Switch between Day / Week / Month grouping |

**Summary cards at the top:**
Total Revenue · Total Profit · Items Sold · Transactions · Avg Transaction · Profit Margin

---

## Settings Quick-Fill

| Setting | Example |
|---|---|
| Store Name | Cool Pharmacy |
| Address Line 1 | 123 Main Street |
| Address Line 2 | Nairobi, Kenya |
| Currency Symbol | KES |
| VAT Percentage | 16 |
| Receipt Footer | Thank you for shopping with us! |

---

## User Permissions

| Permission | What it grants |
|---|---|
| Sales | Process sales and view POS |
| Inventory | Add/edit/delete products and categories |
| Reports | View analytics and transaction history |
| Settings | Change store settings |
| Users | Add/edit/delete staff accounts |

---

## System Reset

**Settings → scroll to Danger Zone → Reset & Renew System**

- Clears: inventory, transactions, customers, categories, settings
- Restores: default admin account (`admin` / `admin`)
- Requires an administrator password and explicit confirmations; unlink peers first
- Creates a pre-reset backup. Keep separately verified backups.

---

## POS Link

| Mode | How |
|---|---|
| Single machine | Standalone Point of Sale |
| Additional till | Configure a unique local till number; pair via the Link panel |
| Remote branch | Encrypted POS Link over a supported network; see LINK.md |

Legacy shared-database modes are disabled.

---

## Common Issues

| Problem | Fix |
|---|---|
| Blank screen | Use View → Refresh; verify any interrupted checkout before retrying |
| Receipt not printing | Check default printer in Windows Settings |
| Wrong currency showing | Update the Currency Symbol in Settings and save |
| Forgot password | Ask another authorized administrator; do not wipe the database |
| Analytics shows `$` | Save your currency symbol in Settings, then reopen Analytics |
