# POS v1.6.5 – Feature Summary

A complete overview of every capability in the current release.

---

## Point of Sale

| Feature | Description |
|---|---|
| Barcode scanning | Scan product barcodes to add items to the cart instantly |
| Product search | Search by name or barcode from the POS screen |
| Cart management | Add, remove, and adjust quantities before checkout |
| Multiple payment methods | Cash and manual M-PESA recording, exact amount and optional M-PESA receipt code |
| Change calculation | Automatic change display for cash payments |
| Hold orders | Park an open order and resume it later |
| Open tabs | Maintain running tabs for customers |
| Receipt printing | Print formatted receipts with store logo and footer |
| VAT / tax | Configurable VAT rate and store-level charge setting |

---

## Inventory Management

| Feature | Description |
|---|---|
| Product management | Add, edit, and delete products with images |
| Category management | Organise products into categories |
| Custom barcodes | Define your own barcode for any product |
| Expiry date tracking | Record and monitor product expiry dates |
| Expiry alerts | Automatic warnings for products nearing or past expiry |
| Low stock alerts | Warnings when stock falls below a defined threshold |
| Cost & sell price | Record buying cost and selling price per product |
| Profit per item | Automatic profit calculation based on cost vs. sell price |

---

## Analytics Dashboard

| Feature | Description |
|---|---|
| Total revenue | Sum of all sales in the selected date range |
| Total profit | Net sales excluding collected tax minus recorded cost; unavailable if historical cost is missing |
| Items sold | Total units sold |
| Transaction count | Number of completed sales |
| Average transaction value | Mean sale value |
| Profit margin | Overall profit percentage |
| Top products – revenue | Bar chart of top 10 products by revenue |
| Top products – quantity | Bar chart of top 10 products by units sold |
| Revenue over time | Line chart groupable by day, week, or month |
| Category performance | Doughnut chart of revenue share by category |
| Date range filter | Filter all analytics by custom start and end dates |
| Live currency symbol | All monetary values use the symbol set in Settings |

---

## Customers

| Feature | Description |
|---|---|
| Customer database | Store customer name, contact, and notes |
| Order history | View customer held orders |
| Customer search | Find customers by name or contact |

---

## Users & Permissions

| Feature | Description |
|---|---|
| Staff accounts | Create accounts for each team member |
| Role-based permissions | Control access to sales, inventory, reports, settings, users |
| Cashier display | Shows the logged-in user name at all times |
| Secure login | Passwords stored with bcrypt hashing |

---

## Transactions

| Feature | Description |
|---|---|
| Transaction history | Full list of all completed sales |
| Filter by cashier | View transactions per staff member |
| Filter by status | Paid / unpaid |
| Date range filter | Narrow results to a date range |
| Transaction detail | View itemised breakdown of any past sale |

---

## Settings

| Feature | Description |
|---|---|
| Store name | Display name used on receipts |
| Address | Two-line address on receipts |
| Contact number | Phone number on receipts |
| Currency symbol | Applies across POS, receipts, and analytics |
| VAT number | Displayed on receipts |
| VAT percentage | Configurable tax rate |
| Logo upload | Upload a store logo for receipts (JPEG/PNG/WebP, max 2 MB) |
| Receipt footer | Custom message at the bottom of every receipt |
| Color palette | Choose from multiple UI color themes |
| System reset | Clears all data and restores the default admin account |

---

## Network / Multi-PC

| Feature | Description |
|---|---|
| Standalone mode | Single machine runs both server and POS |
| Server mode | Legacy mode disabled |
| Terminal mode | Separate devices pair using encrypted POS Link |
| IP configuration | Set unique local till numbers; pair with a one-time code |

---

## System

| Feature | Description |
|---|---|
| Cross-platform | Windows installer workflow; other platforms not validated |
| Offline-first | No internet required; all data stored locally |
| Database backup | Administrator-only full ZIP backup and validated staged restore |
| System reset / renew | Current administrator password, confirmation and recovery backup |
| Default admin | After reset: username `admin` / password `admin`; mandatory replacement |
| Auto port | Server starts on a dynamic port managed by Electron |

## Reliability and security

- Draft and report selection recovery across renderer refresh.
- Shared Ledger/Insights arithmetic and robust chart reopen lifecycle.
- Durable checkout recovery and idempotent stock mutations.
- Session-authenticated local API, permission checks, renderer isolation and input validation.
- Historical receipt and purchase-cost snapshots; audited full manual refund.
- See RELEASE-VALIDATION.md for test results and limits.
