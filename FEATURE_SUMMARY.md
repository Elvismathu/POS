# POS v1.5.1 – Feature Summary

A complete overview of every capability in the current release.

---

## Point of Sale

| Feature | Description |
|---|---|
| Barcode scanning | Scan product barcodes to add items to the cart instantly |
| Product search | Search by name or barcode from the POS screen |
| Cart management | Add, remove, and adjust quantities before checkout |
| Multiple payment methods | Cash, card, and mixed payments |
| Change calculation | Automatic change display for cash payments |
| Hold orders | Park an open order and resume it later |
| Open tabs | Maintain running tabs for customers |
| Receipt printing | Print formatted receipts with store logo and footer |
| VAT / tax | Configurable VAT rate; toggle charge on/off per transaction |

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
| Total profit | Revenue minus cost of goods sold |
| Items sold | Total units sold |
| Transaction count | Number of completed sales |
| Average transaction value | Mean sale value |
| Profit margin | Overall profit percentage |
| Top products – revenue | Bar chart of top 10 products by revenue |
| Top products – quantity | Bar chart of top 10 products by units sold |
| Top products – profit | Bar chart of top 10 products by profit |
| Revenue over time | Line chart groupable by day, week, or month |
| Category performance | Doughnut chart of revenue share by category |
| Top products table | Ranked table with quantity, revenue, profit, and transactions |
| Date range filter | Filter all analytics by custom start and end dates |
| Live currency symbol | All monetary values use the symbol set in Settings |

---

## Customers

| Feature | Description |
|---|---|
| Customer database | Store customer name, contact, and notes |
| Order history | View all past orders for a customer |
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
| Filter by status | Paid / unpaid / all |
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
| Server mode | One machine hosts the database |
| Terminal mode | Additional machines connect to the server over the network |
| IP configuration | Set the server IP and till number per terminal |

---

## System

| Feature | Description |
|---|---|
| Cross-platform | Runs on Windows, macOS, and Linux |
| Offline-first | No internet required; all data stored locally |
| Database backup | Back up all databases to a timestamped folder |
| System reset / renew | Double-confirmed wipe of all records + localStorage |
| Default admin | After reset: username `admin` / password `admin` |
| Auto port | Server starts on a dynamic port managed by Electron |
