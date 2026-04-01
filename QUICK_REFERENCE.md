# POS – Quick Reference

A handy one-page reference for everyday use.

---

## Default Login

| Field | Value |
|---|---|
| Username | `admin` |
| Password | `admin` |

> Change this after first login: **Users** → select admin → **Edit**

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
| Process payment | Click **Pay**, enter amount received, click **Confirm** |
| Print receipt | Automatically prompted after payment |

---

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
- Requires two confirmations
- Cannot be undone — back up first if needed

---

## Network Mode

| Mode | Setting |
|---|---|
| Single machine | Standalone Point of Sale |
| Main server | Network Point of Sale Server |
| Additional till | Network Point of Sale Terminal → enter server IP + till number |

---

## Common Issues

| Problem | Fix |
|---|---|
| Blank screen | Press `Ctrl + R` to reload |
| Receipt not printing | Check default printer in Windows Settings |
| Wrong currency showing | Update the Currency Symbol in Settings and save |
| Forgot password | Use System Reset (clears all data) |
| Analytics shows `$` | Save your currency symbol in Settings, then reopen Analytics |
