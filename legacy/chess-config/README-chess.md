# PyChess Studio 5.1.4 — Custom Icon Edition

A rebuilt chess application with a Python Flet interface, python-chess rules, and a FastAPI server. Desktop, Android and hosted browser clients use the same Python gameplay code. Original PyChess Pygame source and artwork are preserved under `legacy/original-pygame/`; the artwork is reused in the new interface. No hand-written JavaScript, Electron or Capacitor is required for this release. Flet itself uses Flutter and platform-native runtimes.

## 5.1.4 — custom launcher and web icon

The new original PyChess knight branding is already included in the project.

- `assets/icon.png` is the 1024×1024 transparent master image used by the pinned Flet 0.28.3 build process for Windows and Android. The native build generates the platform launcher/executable resources; no icon upload or manual conversion is needed on GitHub.
- Android adaptive launcher icons use the dark background specified in `pyproject.toml`. Android launchers may apply different icon masks.
- The hosted web version serves its own favicon, regular/maskable launcher images, Apple touch icon, manifest and loading logo. The in-app header also uses the custom icon.
- Both manual build workflows and the tag-triggered release workflow validate the branding assets before building. The Python regression suite checks that Flet selects the custom image for each platform and that the hosted app serves the branded images instead of Flet's default images.

Push the entire project including `assets/` and the hidden `.github/` directory, then create the new tag `v5.1.4`. An older tag or a release that already has both application assets will not be rebuilt with the new image. Browser and OS icon caches may retain an old icon until the browser cache is refreshed or the new native app is installed.

## 5.1.3 — fullscreen and hidden menus

PyChess starts with the chessboard in focus mode. Navigation, move history, match actions, settings and PGN tools are hidden until requested.

- **Menu icon:** show or hide all existing navigation and match controls without interrupting the current game. Essential turn information, player cards and important room/game feedback remain visible.
- **Windows / desktop:** the native window starts fullscreen. Click the fullscreen icon or press **F11** to toggle native fullscreen independently of the menu layout. Press **Escape** to leave fullscreen and reveal the menus, except while a game dialog is open.
- **Android / web:** the app starts with hidden menus and fills the available application viewport. Device status/navigation bars, browser chrome and browser fullscreen remain controlled by Android or the browser; on supported desktop browsers, use the browser's own fullscreen shortcut.
- The focus layout sizes the board for the viewport, using a slim player/status rail alongside it in landscape and compact player strips in portrait. Very small viewports can scroll. Changing layout, resizing, or rotating the screen does not reset your match.

All existing game modes, 3D and Classic pieces, themes, PGN tools, AI, online rooms, and the Render configuration remain available.

## 5.1.2 — automatic native release assets

Previously the two standalone build jobs only uploaded temporary GitHub Actions artifacts. Creating a GitHub release did not attach executable downloads. The new `.github/workflows/release-apps.yml` workflow builds from the exact tagged commit, runs regression tests, builds Windows and Android in parallel and attaches the two binary downloads to the matching GitHub Release:

- `PyChess-Studio-Windows.zip` — extract the complete folder before running the EXE; not an installer.
- `PyChess-Studio-Android.apk` — testing APK, not a privately signed Play Store release.

### Publish a new release

1. Commit this project (including the hidden `.github/workflows/release-apps.yml`) to your repository's default branch.
2. Create and push a version tag such as `v5.1.4` on that corrected commit. Alternatively publish a GitHub Release from the corrected tag in the GitHub UI.
3. Open **Actions → Build and Publish Release Apps** and wait until the tests, both build jobs and **Attach apps to GitHub Release** succeed.
4. Open **Releases → v5.1.4 → Assets**. The two application downloads appear in addition to GitHub's automatically generated source archives.

Pushing a matching version tag creates and publishes a release automatically after both builds succeed, if a release does not already exist. If you already published a release, the workflow uploads the missing assets to that release without overwriting existing assets. Duplicate queued runs for the same tag are serialized and skip the build when both named assets exist.

### Fix an existing release with no application downloads

Commit the new workflow to the repository's default branch first. In **Actions → Build and Publish Release Apps → Run workflow**, select the default branch and enter your existing release tag (for example `v5.1.1`) in `release_tag`. The workflow checks out the existing tag, not the selected branch's application code. That tag must include the dependency fixes; if it points at an older broken commit, publish a new version tag on the corrected commit instead. Existing release assets are not overwritten. If immutable releases are enabled, published releases cannot accept new assets; create a new corrected tag and let the workflow publish the release with its files after building.

The publishing job uses the repository's built-in GitHub token with job-scoped `contents: write`. No personal access token is required; repository or organization restrictions can still prevent release publication. Native workflows have not been executed on GitHub-hosted Windows or Android build runners here.

## 5.1.1 release compatibility patch

FastAPI 0.145.0 removed the deprecated `openapi_prefix` constructor argument, which Flet Web 0.28.3 still passes. This caused tests/test_api.py and tests/test_flet.py to fail during collection. The server requirements now pin FastAPI 0.144.0, Starlette 1.11.2, Uvicorn 0.58.0 and Pydantic 2.14.4, with Flet and Flet Web remaining at 0.28.3. CI also checks installed dependency consistency before running tests. The previously patched UTF-8 Windows console setup remains intact.

For an existing repository, replacing `requirements-server.txt` with the supplied file is enough to address the reported constructor mismatch. Commit the change, start a new test run on that commit and create any new release tag from the corrected commit (e.g. v5.1.1). A rerun on an older tag or commit still uses the old dependencies. The complete 5.1.1 package also aligns application/API/build version metadata and adds an OpenAPI regression test.

## What's new in 5.1

- Original 3D-rendered ivory and midnight lacquer pieces, authored with Blender and included as transparent PNGs; no Blender or live 3D engine is required on the device.
- Refined premium dark interface, layered board frame, 3 new board palettes (Studio, Walnut and Marble), 16 board themes total and the Classic piece set remains available in Settings.
- Responsive board and match panel, active-turn player indicators, accurate captured-piece counts, separate quiet-move dots and capture rings, and compact move history with correct numbering for custom PGN positions.
- Stable Python + Flet + FastAPI architecture and independent Windows/Android GitHub Actions workflows. Render configuration is retained.

**What this is not:** the board remains an orthographic chess grid with baked 3D-rendered pieces, not a live camera/orbit renderer. This choice maintains exact click targets and avoids a real-time graphics dependency. Settings retains your earlier preferences.

See [Design notes](docs/design-system.md) and [Validation report](docs/validation-report.md) for the 3DViz Pro Max guidance, actual checks and outstanding limitations.

## Quick start (recommended on Windows)

Install Python 3.12. Extract the ZIP, then open a terminal in the extracted directory containing `main.py`.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python main.py
```

For Linux/macOS use `python3 -m venv .venv` and `source .venv/bin/activate` instead of the first two commands. Linux Flet desktop may require an installed GTK runtime. Flet is pinned to 0.28.3 because the Python controls and packaging commands target that API. Optional Stockfish: install the executable for the host system, put it on PATH or set `STOCKFISH_PATH` to its absolute path before starting. The app otherwise uses its built-in time-bounded Python engine; no stockfish binary is bundled.

## Web locally, including online play

```bash
python -m pip install -r requirements-server.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000 in a browser. The same FastAPI service hosts the Flet client at `/`, game endpoints under `/api/`, API documentation at `/docs`, and health at `/health`. Keep port 8000 for this local command; on Render the supplied PORT environment variable is used. This is a dynamic server-hosted Flet web app (not a static offline PWA).

To test multiplayer: open the app from two browser profiles, tap the **Menu** icon to reveal navigation, then use **Online → Create**, copy the eight-character room code shown below the board, then **Online → Join** on the other profile. Creator plays White. Alternatively choose Find match in both sessions; the server pairs available casual public rooms. Native apps show the navigation via the **Menu** icon, then use **Online** and the **Hosted API URL** field with the same service's HTTPS base URL. Localhost HTTP is supported on desktop for development. On Android use the public HTTPS URL; emulator/device localhost is not the development computer.

Online rooms enforce turn ownership, legal moves, two seats, private random bearer tokens, stale-position checks and resignation/draws. The Flet client polls every second while in a room and retries temporary connection failures; the backend also exposes authenticated WebSocket change notifications. Flet session reconnection retains room credentials while its session lives; a full browser refresh/new native session may lose credentials. There is no cloud identity or durable game recovery. Rooms are held in server memory, expire six hours after the last game action, and are lost on restart. Do not run multiple workers or instances.

## Deploy to Render (single service)

1. Push the contents of this project folder to a new GitHub repository (including hidden `.github` and `render.yaml`).
2. Create a Render Blueprint from that repository using the provided `render.yaml`, or create a Python Web Service manually.
3. Use build command `pip install -r requirements-server.txt`.
4. Use start command `uvicorn backend.main:app --host 0.0.0.0 --port $PORT --workers 1`.
5. Set health check to `/health`. The Blueprint sets Python 3.12.11.
6. Open the public HTTPS URL after deployment succeeds. Use that URL for Windows/Android online rooms.

Render may charge for a plan and free services may sleep. Review the selected plan before provisioning. No Render deployment has been performed. This single-service design is intended for development and private play; public scale needs rate limits, persistence, authentication, monitoring and load tests.

## Build Windows and Android

The client dependencies are separate from server-only dependencies to avoid packaging FastAPI and native server libraries into Android. See `pyproject.toml` for the application metadata. Flet 0.28.3 expects the Flutter 3.29.x toolchain.

**Windows:** on Windows install Visual Studio with Desktop development with C++, Python 3.12, and the compatible Flutter SDK (or let Flet provision it). Then:

```powershell
python -m pip install -r requirements.txt
flet build windows
```

Use the generated `build/windows/` directory (EXE plus required runtime files); do not distribute the EXE alone. A signed installer requires additional packaging/signing.

**Android:** install the supported Android SDK, JDK and Flutter toolchain, then:

```bash
python -m pip install -r requirements.txt
flet build apk
```

Check `build/apk/` for the APK and test on a device. For Play Store release use `flet build aab` and your own signing credentials; never commit signing secrets. Stockfish is optional only on supported hosts with an executable; the Python engine is the portable default.

### Build both apps using GitHub Actions (no local Flutter installation required)

The ZIP contains the repository files directly at its root, including the hidden `.github/workflows/` folder. Use a new GitHub repository or update your existing PyChess repository.

1. Extract the ZIP. Upload the **contents** (not the enclosing folder or ZIP file) to the root of your GitHub repository, on its default branch (usually `main`). Make sure the workflow files are present under `.github/workflows/`. If uploading through a browser omits the hidden folder, use Git or GitHub Desktop instead.
2. Open your repository's **Actions** tab. If prompted, enable workflows.
3. Choose **Build Windows Desktop** or **Build Android APK** from the left sidebar.
4. Click **Run workflow**, select your branch, then click the green **Run workflow** button again.
5. Open the run after it completes successfully. Scroll to **Artifacts**.

| Workflow | Workflow file | Artifact |
|---|---|---|
| Build Windows Desktop | `.github/workflows/windows-desktop.yml` | `PyChess-Studio-Windows` |
| Build Android APK | `.github/workflows/android-apk.yml` | `PyChess-Studio-Android` |
| Build and Publish Release Apps | `.github/workflows/release-apps.yml` | Windows ZIP and Android APK attached to tagged GitHub Release |
| Chess regression tests | `.github/workflows/test.yml` | Test results in run logs; runs on pushes and pull requests |

**Windows UTF-8 workaround:** the Windows job sets `PYTHONUTF8=1` and `PYTHONIOENCODING=utf-8`, configures the PowerShell console to UTF-8 (code page 65001), and checks the Unicode bullet before calling Flet. This targets the reported `UnicodeEncodeError: 'charmap' codec can't encode character '\u25cf'` in redirected CI logs. Commit the revised workflow and start a new workflow run from the updated branch; rerunning an old commit may reuse its original workflow. A hosted Windows run is still needed to confirm the build.

Download the Windows artifact, extract the entire archive, and launch the application EXE in that folder. Keep the accompanying data files and DLLs with it. Download and extract the Android artifact, then transfer the APK to a compatible Android device and install it for testing.

These build jobs are intentionally manual, so ordinary code changes do not consume native-build minutes. Artifacts are retained for 14 days, subject to repository settings. The Android workflow does not use a private release signing key; Flet's default testing signature is not suitable for a Play Store release or guaranteed to persist across separate hosted runners. A release keystore and signed release process are needed for distribution and reliable upgrades. The Windows output is a portable application, not a signed installer.

The build workflows are configured and their YAML and archive inclusion have been checked, but neither native build has been executed on GitHub Actions here. Inspect the runner logs and test the actual output on Windows and Android before redistribution.

For your web app, follow the Render deployment section above. All three platforms use the same Python gameplay implementation; supply the deployed Render HTTPS URL in the native apps for online play.

## What is implemented

- Two selectable piece sets (12 original classic PNGs and 12 new Blender-rendered PNGs), 16 board color themes, highlighted selection/legal targets/last move and check, board flip, responsive mobile/desktop board sizing, persistent preferences and reduced-motion toggle.
- Human versus computer as either color, local two-player, underpromotion choice, undo, resignation and explicit draw claims.
- python-chess move generation, castling, en passant, mate, stalemate, automatic game-end and repetition rules, SAN history, PGN import and selectable export.
- Asynchronous iterative-deepening Python search with alpha-beta pruning and bounded difficulty budgets (150 ms to 2.5 s, not a device benchmark), optional Stockfish UCI integration, position suggestions with evaluation and depth; analysis disabled during online play.
- Four original mate-in-one practice positions; any valid mating move is accepted. Local profile and unique puzzle progress.
- Invitation rooms, casual matchmaking, authenticated server-side move ownership, protected state endpoint, WebSocket notification endpoint and automatic polling client.

## Validation

Run `python -m pip install -r requirements-dev.txt`, then `python -m pip check` and `python -m pytest -q`.

For 5.1.1, the exact reported error was reproduced with FastAPI 0.168.4. The pinned compatible setup passed all 19 tests and dependency checks; local Uvicorn startup, health, web root, 3D piece serving, OpenAPI, docs and room creation returned successful responses. Two dependency deprecation warnings remain non-fatal. The native GitHub Windows/Android and live Render deployments must still be run.
The initial 5.1 delivery passed 18 regression tests: game rules and PGN, AI and puzzles, API routes/room authorization and matchmaking, WebSocket notifications, and actual Flet WebSocket protocol initialization/game input at desktop and mobile viewport sizes, plus responsive control-tree sizing, selection and capture markers, flipped capture counts, en passant, PGN numbering, and both complete asset sets. The tests do not constitute a visual browser screenshot test or a native packaging test. Flet 0.28.3, python-chess 1.999 and Python 3.12 were used. The test environment emitted two dependency deprecation warnings (pytest/anyio and Starlette TestClient/httpx), not failures.

## Remaining work / limitations

This is a tested development release, not a production-ready commercial multiplayer service. Full visual browser, Windows desktop, Android device, and live Render deployment tests have not been completed. No signed APK, EXE or installer is bundled. No cloud user registration, PostgreSQL, global leaderboard/Elo, durable games, timed matches, sound playback, drag-and-drop or full piece movement/capture animations are implemented. Original sound assets are retained for integration. Online rooms and matchmaking are casual/temporary and have no automated abuse prevention, account-based identity or anti-cheat. Stockfish requires a separately installed executable; it was not available for testing here. Review python-chess and Stockfish GPL licensing obligations before redistribution; the original project MIT license is preserved.
