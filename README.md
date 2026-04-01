<div align="center">

<img src="assets/images/logo.svg" alt="POS Logo" width="160"/>

# POS●

### Pharmacy Point of Sale

[![Version](https://img.shields.io/badge/version-1.5.1-5cb85c)](https://github.com/Elvismathu/pos/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Elvismathu/pos/total?color=5cb85c)](https://github.com/Elvismathu/pos/releases)
[![Build](https://github.com/Elvismathu/pos/actions/workflows/build.yml/badge.svg)](https://github.com/Elvismathu/pos/actions/workflows/build.yml)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)](https://github.com/Elvismathu/pos/releases/latest)

**Fast, offline-first desktop POS system built for pharmacies.**  
Works standalone on a single machine or across multiple tills on a network.  
No internet required at runtime.

[**Download**](#-download) · [**Screenshots**](#-screenshots) · [**Features**](#-features) · [**Build**](#-build-from-source) · [**Contributing**](#-contributing)

</div>

---

## 📦 Download

> **[→ Get the latest release](https://github.com/Elvismathu/pos/releases/latest)**

| Platform | Installer |
|---|---|
| **Windows 10 / 11** | `POS-Setup-1.5.1.exe` |
| **macOS** | `POS-1.5.1.dmg` |
| **Linux (Debian / Ubuntu)** | `pos_1.5.1_amd64.deb` |
| **Linux (Fedora / RHEL)** | `pos-1.5.1.x86_64.rpm` |

> After install, log in with **Username:** `admin` **Password:** `admin`

---

## 📸 Screenshots

| Login | Point of Sale |
|:---:|:---:|
| ![Login](screenshots/login.png) | ![POS](screenshots/pos.png) |

| Analytics Dashboard | Settings |
|:---:|:---:|
| ![Analytics](screenshots/analytics.png) | ![Settings](screenshots/settings.png) |

| Colour Themes | |
|:---:|:---:|
| ![Themes](screenshots/themes.png) | |

---

## ✨ Features

### 🛒 Point of Sale
- Barcode scanning for instant product lookup
- Cart management with quantity adjustments and discounts
- Cash, card, and mixed payment support
- Automatic change calculation
- Hold orders and resume them later
- Customer open tabs
- Configurable VAT / tax rate with per-transaction toggle
- Receipt printing with store logo and custom footer

### 📦 Inventory
- Add, edit, and delete products with images (JPEG / PNG / WebP)
- Category management
- Expiry date tracking with automatic warnings
- Low stock alerts
- Custom barcode support
- Cost price, sell price, and per-item profit tracking

### 📊 Analytics Dashboard
- **KPI summary strip** — Revenue, Profit, Items Sold, Transactions, Avg Sale, Margin
- **Top Products by Revenue** — bar chart, top 10
- **Top Products by Quantity** — bar chart, top 10
- **Revenue & Profit Over Time** — line chart, group by day / week / month
- **Sales by Category** — doughnut chart
- Date range filtering (default: last 30 days)
- Currency symbol synced live from Settings
- **Single-PNG export** — entire dashboard in one image with KPI strip, all charts, and branded header

### 👥 Customers & Users
- Customer database with full order history
- Staff accounts with granular role-based permissions
- Secure bcrypt password hashing

### 🌐 Multi-PC Network Support
- **Standalone** — one machine runs everything
- **Server mode** — one PC hosts the database
- **Terminal mode** — additional tills connect over the local network

### ⚙️ System
- Multiple colour palette themes
- Database backup
- **System Reset** — wipes all records in-memory and on disk, restores default admin

---

## 🚀 Build from Source

### Prerequisites

- [Node.js 18 or later](https://nodejs.org)
- Windows 10 / 11 (for Windows builds)

### One-click — Windows

1. Extract the source folder
2. Double-click **`BUILD.bat`**
3. Installer appears in `dist\` automatically

### Manual

```bash
# Clone
git clone https://github.com/Elvismathu/pos.git
cd pos

# Install all dependencies (includes Chart.js — no CDN needed)
npm install --legacy-peer-deps

# Run in development
npm start

# Build installers
npm run build:win      # → dist/POS-Setup-1.5.1.exe
npm run build:mac      # → dist/POS-1.5.1.dmg
npm run build:linux    # → dist/*.deb + *.rpm
```

```bash
npm test               # Run test suite
gulp                   # Rebuild bundled CSS / JS assets
```

---

## 🗂️ Project Structure

```
pos/
├── api/
│   ├── db.js               # Shared NeDB singleton — all routes use one in-memory store
│   ├── analytics.js        # /analytics/* endpoints
│   ├── inventory.js        # Products and stock
│   ├── transactions.js     # Sales and orders
│   ├── customers.js        # Customer records
│   ├── categories.js       # Product categories
│   ├── settings.js         # Store configuration
│   ├── users.js            # Staff accounts
│   └── system.js           # Reset and backup
├── assets/
│   ├── js/
│   │   ├── pos.js          # Core POS logic
│   │   ├── analytics.js    # Analytics dashboard (Chart.js, export)
│   │   └── checkout.js     # Payment handling
│   ├── css/                # Themes and stylesheets
│   └── images/             # Logo and icons
├── index.html              # Main UI (login + app)
├── analytics-modal.html    # Analytics dashboard modal
├── start.js                # Electron main process
├── server.js               # Express server
├── renderer.js             # Renderer bootstrap
├── electron-builder.yml    # Installer config
├── forge.config.js         # Forge config
└── BUILD.bat               # One-click Windows build
```

---

## 🔧 First-Time Setup

1. Launch POS and sign in with `admin` / `admin`
2. Open **Settings** (⚙ icon)
3. Enter your store name, address, currency symbol, and VAT rate
4. Upload a logo and set a receipt footer
5. **Save Settings**
6. Open **Users** and create accounts for your staff

---

## 🌐 Network / Multi-Till Setup

**Server machine** → Settings → Application → `Network Point of Sale Server`

**Each terminal** → Settings → Application → `Network Point of Sale Terminal`  
→ Enter the server's IP address and a unique till number → Save

---

## ♻️ System Reset

Settings → scroll to **Danger Zone** → **Reset & Renew System** → confirm twice.

Clears all inventory, transactions, customers, categories, and settings from both memory and disk. Restores `admin` / `admin`.

---

## 🛠️ Tech Stack

| Layer | Library |
|---|---|
| Desktop shell | [Electron](https://electronjs.org) |
| Backend API | [Express.js](https://expressjs.com) |
| Database | [NeDB](https://github.com/seald-io/nedb) — embedded, fully offline |
| Frontend | jQuery · Bootstrap 3 |
| Charts | [Chart.js 4](https://www.chartjs.org) — bundled locally, no CDN |
| Auth | [bcryptjs](https://github.com/dcodeIO/bcrypt.js) |
| Build | [Electron Builder](https://www.electron.build) · [Electron Forge](https://www.electronforge.io) |

---

## 🤝 Contributing

Pull requests are welcome. For major changes please open an issue first to discuss the approach.

1. Fork → create branch: `git checkout -b feat/my-feature`
2. Commit: `git commit -m "feat: describe your change"` ([Conventional Commits](https://www.conventionalcommits.org))
3. Push and open a PR against `main`

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

---

## 📄 License

[MIT](LICENSE) © 2026 Elvismathu

---

<div align="center">

[Report a Bug](https://github.com/Elvismathu/pos/issues/new?template=bug_report.md) · [Request a Feature](https://github.com/Elvismathu/pos/issues/new?template=feature_request.md)

</div>
