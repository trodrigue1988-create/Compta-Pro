@echo off
REM =============================================================================
REM  build-electron.bat  —  Build Compta Pro Windows .exe installer
REM  Run this file on Windows (double-click or PowerShell)
REM =============================================================================
REM  Usage:
REM    build-electron.bat           — builds Windows NSIS installer (x64 + ia32)
REM    build-electron.bat portable  — builds portable .exe only
REM =============================================================================

setlocal enabledelayedexpansion
set TARGET=%1

echo ============================================================
echo   Compta Pro — Windows Electron Builder
echo ============================================================
echo.

REM 1. Check Node.js
echo ^> Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
  echo ERROR: Node.js not found.
  echo Download from https://nodejs.org ^(choose LTS^)
  pause
  exit /b 1
)
node --version
echo.

REM 2. Install npm dependencies
echo ^> Installing dependencies...
call npm install
if %errorlevel% neq 0 ( echo ERROR: npm install failed. & pause & exit /b 1 )

REM 3. Ensure electron + electron-builder are installed
echo.
echo ^> Checking Electron...
call npm list electron --depth=0 >nul 2>&1
if %errorlevel% neq 0 (
  echo   Installing electron...
  call npm install --save-dev electron
)
call npm list electron-builder --depth=0 >nul 2>&1
if %errorlevel% neq 0 (
  echo   Installing electron-builder...
  call npm install --save-dev electron-builder
)

REM 4. Build Vite React app
echo.
echo ^> Building React app...
call npx vite build
if %errorlevel% neq 0 ( echo ERROR: Vite build failed. & pause & exit /b 1 )

REM 5. Build Electron Windows installer
echo.
if "%TARGET%"=="portable" (
  echo ^> Building portable .exe...
  call npx electron-builder --win portable --x64 --config electron-builder.yml
) else (
  echo ^> Building NSIS installer ^(x64 + ia32^)...
  call npx electron-builder --win --x64 --ia32 --config electron-builder.yml
)

if %errorlevel% neq 0 ( echo ERROR: electron-builder failed. & pause & exit /b 1 )

echo.
echo ============================================================
echo   Build complete!
echo   Installer is in the .\release\ folder.
echo ============================================================
echo.
dir release\*.exe 2>nul
echo.
pause
