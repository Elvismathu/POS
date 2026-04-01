# POS – Installation Guide

## Option 1 — Install from a release (recommended)

This is the easiest way for end users who just want to run POS.

1. Go to the [Releases page](https://github.com/Elvismathu/POS/releases/latest).
2. Download the installer for your platform:

   | Platform | File to download |
   |---|---|
   | Windows 10 / 11 | `POS-Setup-x.x.x.exe` |
   | macOS | `POS-x.x.x.dmg` |
   | Ubuntu / Debian | `pos_x.x.x_amd64.deb` |
   | Fedora / RHEL | `pos-x.x.x.x86_64.rpm` |

3. Run the installer and follow the wizard.
4. Launch **POS** from your desktop or Start Menu.
5. Log in with the default credentials:
   - **Username:** `admin`
   - **Password:** `admin`

> ⚠️ Change the admin password in **Settings → Users** after first login.

---

## Option 2 — Build from source (Windows, one click)

For users who have downloaded the source code and want to build the installer themselves.

**Prerequisite:** [Node.js 18 or later](https://nodejs.org/en/download)

1. Extract the source folder anywhere on your Windows PC.
2. Double-click **`BUILD.bat`**.
3. The script will install dependencies and build the installer automatically.
4. When the build finishes, the output folder opens automatically. Your installer is:
   ```
   dist\POS-Setup-x.x.x.exe
   ```

---

## Option 3 — Build from source (manual / all platforms)

**Prerequisites:** Node.js 18+, Git

```bash
# Clone the repository
git clone https://github.com/Elvismathu/POS.git
cd POS

# Install dependencies
npm install --legacy-peer-deps

# Build for your platform
npm run build:win      # Windows → dist/*.exe
npm run build:mac      # macOS  → dist/*.dmg
npm run build:linux    # Linux  → dist/*.deb + *.rpm
```

---

## First-Time Setup

After launching POS for the first time:

1. **Log in** — username: `admin`, password: `admin`
2. Open **Settings** (⚙ gear icon in the toolbar)
3. Fill in your store details:
   - Store name, address, contact number
   - Currency symbol (e.g. `KES`, `USD`, `£`)
   - VAT number and percentage (toggle "Charge VAT" if applicable)
   - Upload your store logo
   - Add a receipt footer message
4. Click **Save Settings**
5. Go to **Users** and add your staff accounts with appropriate permissions

---

## Network / Multi-PC Setup

POS supports a server + terminal architecture for multiple tills.

### Server machine
1. Open Settings → Application → select **"Network Point of Sale Server"**
2. Note the machine's local IP address (e.g. `192.168.1.10`)

### Each terminal
1. Open Settings → Application → select **"Network Point of Sale Terminal"**
2. Enter the **Server IP Address** of the server machine
3. Set a unique **Till Number** for this terminal
4. Click **Save Settings**

All terminals will now share the same database on the server machine.

---

## Resetting the System

To wipe all data and start fresh:

1. Open **Settings** (⚙ icon)
2. Scroll to the **Danger Zone** section at the bottom
3. Click **Reset & Renew System**
4. Confirm twice when prompted
5. The system clears all records and reloads with the default admin account

> This cannot be undone. Consider using **Backup** first.

---

## Troubleshooting

**App won't start on Windows**
- Make sure you ran the installer (not just extracted a zip)
- Try running as Administrator if you see permission errors

**Blank screen on launch**
- Right-click the app → Reload, or press `Ctrl + R`

**Port conflict error in logs**
- Another instance of POS is already running — close it first

**Receipt printer not working**
- Ensure your printer is set as the default Windows printer
- Use the browser's print dialog that appears after checkout

**Lost admin password**
- Use **Reset & Renew System** in Settings to restore the default `admin` / `admin` credentials (this clears all data)

---

## Uninstalling

**Windows:** Go to Settings → Apps → POS → Uninstall  
**macOS:** Drag POS from Applications to Trash  
**Linux:** `sudo apt remove pos` or `sudo rpm -e pos`

Your database files are stored separately in your user data folder and are not removed by uninstalling.
