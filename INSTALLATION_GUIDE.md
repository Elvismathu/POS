# POS – Installation and upgrade guide (Windows)

This archive contains the full v1.6.5 source. It does not contain a prebuilt installer.

## Upgrade an existing installation

1. Back up the existing records with **File → Backup** (or your previous version's supported backup procedure). Keep a separate copy of the existing data directory while POS is closed.
2. Close all POS processes. Build the new installer as described below, or run the updated source on a separate test machine/profile first.
3. Do not delete the existing database directory or reset the system during an upgrade. Test the upgrade on a copy of the data before using the new version on a live till.
4. Verify staff accounts, stock, existing sales, held orders and store settings. See [RELEASE-VALIDATION.md](RELEASE-VALIDATION.md) for the acceptance checklist.

## Replacing an existing source checkout

Extract this archive into a new clean folder. Copying it over an older repository does not remove files absent from the new archive. If publishing to an existing GitHub repository, review and commit the deletion of obsolete source files and workflows. The only workflow files in this release are `build.yml`, `test.yml`, and `release.yml`. Preserve the repository metadata and separate POS database backups.

## Build the Windows installer

**Prerequisites:** Windows 10/11, Node.js 20 or later, npm, internet for dependencies and build tools.

- Extract the ZIP, open its POS-main folder, then double-click `BUILD.bat`.
- Alternatively, open PowerShell in the source folder:

```powershell
npm ci --legacy-peer-deps
npm run test:all
npm run dist:win
```

Find the installer in `dist\POS-Setup-1.6.5.exe`. An unsigned installer may prompt a Windows warning; verify its source before running it.

To start directly from the source, use `npm start` after installing dependencies. The asset build is automatic. GitHub Actions can also build the Windows installer. Additional platforms are not validated by this release.

## First-time setup

1. For a fresh database, sign in with `admin` / `admin`; replace the password when prompted.
2. Open **Settings**, fill in store name, address, contact, currency (e.g. KES), VAT configuration, receipt footer and optional logo.
3. Set a distinct local till number for each device. Save Settings.
4. Open **Users** and add individual staff accounts with the required permissions.
5. Add product categories and stock, check expiry dates, and test receipts with the intended printer.

## New checkout payment methods

Cash remains available. Select **M-PESA** for a customer payment received in your merchant account; the sale total is filled automatically. Confirm only after checking that the correct funds were received. An optional M-PESA receipt code may be recorded for reconciliation. POS does not send an STK prompt, verify receipt codes with a provider, or send a refund. Existing Card sales stay in history with their original payment method.

## Multiple tills

Each PC runs independently. A staff member with Settings permission can use **Link** in the left rail, turn it on, and pair computers using a single-use code. Follow [LINK.md](LINK.md). The earlier shared-database Server/Terminal mode is disabled in this secured version. POS Link replicates data; offline stock availability is not globally reserved.

## Backup, restore and reset

Use **File → Backup** as an administrator to save a full ZIP snapshot. Protect the ZIP as sensitive store data. To restore, sign in as an administrator, unlink peers first, and select **File → Restore**. The validated archive is staged and applied before loading the database on restart; a prior-data recovery folder is retained.

For a deliberate fresh start, use **Settings → Danger Zone → Reset & Renew System** as an administrator. Enter the current password and confirm the operation. All store records are cleared after creating a recovery backup. It is not a password-recovery shortcut.

## Troubleshooting

- Blank or stale screen: use **View → Refresh**. A refresh should retain an unpaid draft, report filters and saved data. Check any visible error notice before attempting another sale.
- Forgotten password: ask another authorized administrator to reset the account. Do not reset the database merely to regain access.
- Printer: check the Windows default printer and run a test receipt.
- Link unavailable: verify your Settings permission, reopen Link, and follow the displayed diagnostic. Check network connectivity.
- Before live use, complete the acceptance checklist linked above.

Uninstalling the Windows application should not be treated as a secure database deletion procedure.
