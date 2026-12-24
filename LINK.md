# POS Link and the new interface

## Linking two copies (network, ethernet cable, internet)
Open **Link** in the left rail.
1. On both computers turn **Link** on (it is off by default).
2. On computer A: *Add a computer → Show a code here → Create a link code*.
3. On computer B: *Enter a code from another computer*, type A's address (or press **Scan** on a LAN/cable) and the code.

From then on stock, sales, customers and categories stay in step in the background.
Each copy keeps its own database and works offline; changes merge when the link returns.

* **Same router / Wi-Fi:** automatic discovery (UDP 47322) + TCP port **47321**.
* **Ethernet cable:** connect the two PCs directly, wait ~1 min for 169.254.x.x addresses, press Scan.
* **Internet:** forward TCP 47321 on the always-on computer's router (or use Tailscale/ZeroTier) and enter `address:47321`.

Security: every message is AES-256-GCM encrypted with a key only the two paired computers hold; link codes are
single-use (24 h); replayed/tampered packets are rejected; the control API is localhost-only, session-authenticated and requires Settings permission.
Stock is merged as signed movements (not last-write-wins). Offline sales are not cross-device reserved: reconcile any negative stock or conflicts after reconnection. Set distinct local till numbers.
Unlink all peers before a local reset or restore. The old shared database server/terminal option is disabled.

## Category icons
*Categories → +* opens the picker: 59 medical icons in six groups (search, e.g. "malaria") and 8 colours.
Icons appear on the category chips above the shelf, on every product tile, and in the category/product lists.

## Build
`npm start` and the packaging scripts now run `npm run build:assets` first (creates `assets/dist`).
Tests: `npm run test:link` (two real instances, 14 checks).

## Releasing (GitHub Actions)
```
git tag v1.6.4
git push origin v1.6.4
```
`.github/workflows/release.yml` runs the complete regression suite, builds the Windows installer (`POS-Setup-<version>.exe`) and publishes it on the repository's **Releases** page. You can also start it by hand from the Actions tab. The installer is unsigned, so Windows SmartScreen will warn on first launch.
