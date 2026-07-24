#!/usr/bin/env bash
# =============================================================================
# build-electron.sh  —  Build Compta Pro Electron app (Linux / macOS)
# =============================================================================
# Usage:
#   chmod +x build-electron.sh
#   ./build-electron.sh           # builds for current platform
#   ./build-electron.sh --win     # cross-compile Windows installer (needs Wine)
#   ./build-electron.sh --mac     # macOS DMG
#   ./build-electron.sh --linux   # Linux AppImage + deb
# =============================================================================

set -e

PLATFORM="${1:-}"

echo "╔══════════════════════════════════════════════════╗"
echo "║          Compta Pro — Electron Builder           ║"
echo "╚══════════════════════════════════════════════════╝"
echo ""

# 1. Check Node / npm
echo "▸ Checking Node.js..."
node --version || { echo "❌  Node.js not found. Install from https://nodejs.org"; exit 1; }
npm --version  || { echo "❌  npm not found."; exit 1; }

# 2. Install dependencies
echo ""
echo "▸ Installing dependencies..."
npm install

# 3. Install electron + electron-builder if not present
echo ""
echo "▸ Checking Electron dependencies..."
if ! npm list electron --depth=0 &>/dev/null; then
  echo "  Installing electron..."
  npm install --save-dev electron
fi
if ! npm list electron-builder --depth=0 &>/dev/null; then
  echo "  Installing electron-builder..."
  npm install --save-dev electron-builder
fi

# 4. Build Vite (React) app
echo ""
echo "▸ Building React app (Vite)..."
npx vite build

# 5. Build Electron installer
echo ""
echo "▸ Building Electron installer..."
if [ "$PLATFORM" = "--win" ]; then
  echo "  Target: Windows (requires Wine on Linux)"
  npx electron-builder --win --x64 --config electron-builder.yml
elif [ "$PLATFORM" = "--mac" ]; then
  echo "  Target: macOS"
  npx electron-builder --mac --config electron-builder.yml
elif [ "$PLATFORM" = "--linux" ]; then
  echo "  Target: Linux"
  npx electron-builder --linux --config electron-builder.yml
else
  echo "  Target: current platform"
  npx electron-builder --config electron-builder.yml
fi

echo ""
echo "✅  Build complete! Installers are in the ./release/ folder."
echo ""
ls -lh release/ 2>/dev/null || true
