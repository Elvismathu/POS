@echo off
setlocal EnableDelayedExpansion
title POS – Windows Build

echo.
echo  ============================================================
echo   POS – Windows Installer Builder
echo  ============================================================
echo.

:: ── Check Node.js ───────────────────────────────────────────────────────────
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo  [ERROR] Node.js is not installed or not in PATH.
    echo.
    echo  Please install Node.js 18 or later from:
    echo  https://nodejs.org/en/download
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo  [OK] Node.js found: %NODE_VER%

:: ── Check npm ───────────────────────────────────────────────────────────────
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo  [ERROR] npm not found. Re-install Node.js.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('npm -v') do set NPM_VER=%%v
echo  [OK] npm found: %NPM_VER%

:: ── Move into the project directory ─────────────────────────────────────────
cd /d "%~dp0"
echo  [OK] Working directory: %CD%

:: ── Install dependencies ─────────────────────────────────────────────────────
echo.
echo  [1/3] Installing dependencies (this may take a few minutes)...
echo.
call npm install --legacy-peer-deps
if %errorlevel% neq 0 (
    echo.
    echo  [ERROR] npm install failed. Check errors above.
    pause
    exit /b 1
)
echo.
echo  [OK] Dependencies installed.

:: ── Build the installer ──────────────────────────────────────────────────────
echo.
echo  [2/3] Building Windows installer...
echo.
call npm run build:win
if %errorlevel% neq 0 (
    echo.
    echo  [WARN] electron-builder failed. Trying electron-forge...
    echo.
    call npm run make-win
    if %errorlevel% neq 0 (
        echo.
        echo  [ERROR] Both build methods failed. Check the output above.
        pause
        exit /b 1
    )
)

:: ── Locate the output ────────────────────────────────────────────────────────
echo.
echo  [3/3] Locating installer...
echo.

set "SETUP_FILE="

:: electron-builder outputs to dist\
for /r dist %%f in (*Setup*.exe *-Setup.exe POS*.exe) do (
    if not defined SETUP_FILE set "SETUP_FILE=%%f"
)

:: electron-forge outputs to out\make\squirrel.windows\x64\
if not defined SETUP_FILE (
    for /r out %%f in (*Setup.exe) do (
        if not defined SETUP_FILE set "SETUP_FILE=%%f"
    )
)

echo.
echo  ============================================================
if defined SETUP_FILE (
    echo   BUILD SUCCESSFUL!
    echo.
    echo   Installer: !SETUP_FILE!
    echo  ============================================================
    echo.
    echo  Opening output folder...
    for %%f in ("!SETUP_FILE!") do explorer "%%~dpf"
) else (
    echo   Build completed – installer location unknown.
    echo   Check the  dist\  or  out\  folder.
    echo  ============================================================
)

echo.
pause
endlocal
