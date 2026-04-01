# Building POS – Windows Setup (.exe)

## Prerequisites

| Requirement | Version | Download |
|---|---|---|
| **Node.js** | 18 or later | https://nodejs.org/en/download |
| **Windows** | 10 / 11 | — |

> **macOS / Linux users:** see the Alternative Commands section at the bottom.

---

## Quickest way — double-click to build

1. Extract this project folder anywhere on your Windows PC.
2. Double-click **`BUILD.bat`**.
3. The script will:
   - Check Node.js is installed
   - Run `npm install`
   - Build the installer
   - Open the output folder automatically
4. Your installer will be at:
   ```
   dist\POS-Setup-1.5.1.exe
   ```

---

## Manual build (command line)

Open a terminal inside the project folder and run:

```bat
npm install --legacy-peer-deps
npm run build:win
```

The installer appears in the `dist\` folder.

---

## What the installer does

- Runs a standard Windows setup wizard (Next → Next → Install)
- Lets the user choose the installation directory
- Creates a **Desktop shortcut** and a **Start Menu** entry
- Includes an uninstaller (Add/Remove Programs)

---

## Alternative commands

| Goal | Command |
|---|---|
| Windows installer (electron-forge) | `npm run make-win` |
| macOS DMG | `npm run build:mac` |
| Linux .deb / .rpm | `npm run build:linux` |
| Run in dev mode | `npm start` |

---

## Troubleshooting

**`node-gyp` / native module errors**
```
npm install --legacy-peer-deps --ignore-scripts
npm run build:win
```

**`EACCES` / permission errors on Windows**
Run the terminal as Administrator.

**Antivirus blocks the build**
Temporarily disable real-time protection during the build — Electron packagers write many small files quickly and some AV products flag this.

**Output folder**
- `dist\` — electron-builder output
- `out\` — electron-forge output
