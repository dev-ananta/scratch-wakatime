#!/usr/bin/env bash
# ============================================================
# Scratch WakaTime — Build & Package Script
# Creates distribution-ready zip files for each browser
# ============================================================

set -e

VERSION="1.0.0"
OUT="dist"

echo "🐱 Building Scratch WakaTime v${VERSION}..."
echo ""

# Create output directory
mkdir -p "$OUT"

# ── Chromium (Chrome, Edge, Arc, Zen) ────────────────────────
echo "📦 Packaging Chromium extension (MV3)..."
zip -r "${OUT}/scratch-wakatime-chromium-v${VERSION}.zip" \
  manifest.json \
  popup.html \
  src/ \
  icons/ \
  --exclude "src/background-mv2.js" \
  -q

echo "   ✅ ${OUT}/scratch-wakatime-chromium-v${VERSION}.zip"

# ── Firefox ───────────────────────────────────────────────────
echo "📦 Packaging Firefox extension (MV2)..."

# Create a temp dir for Firefox build
rm -rf /tmp/swt-firefox
mkdir -p /tmp/swt-firefox

# Copy shared files
cp -r src /tmp/swt-firefox/
cp popup.html /tmp/swt-firefox/
cp -r icons /tmp/swt-firefox/

# Use Firefox-specific manifest
cp firefox/manifest.json /tmp/swt-firefox/manifest.json

# Package
cd /tmp/swt-firefox
zip -r "${OLDPWD}/${OUT}/scratch-wakatime-firefox-v${VERSION}.xpi" . -q
cd -

rm -rf /tmp/swt-firefox
echo "   ✅ ${OUT}/scratch-wakatime-firefox-v${VERSION}.xpi"

# ── Safari note ───────────────────────────────────────────────
echo ""
echo "🍎 Safari requires macOS + Xcode conversion:"
echo "   xcrun safari-web-extension-converter scratch-wakatime/ \\"
echo "     --app-name 'Scratch WakaTime' \\"
echo "     --bundle-identifier com.yourname.scratch-wakatime"
echo "   See safari-ext/SAFARI_BUILD_GUIDE.md for details."
echo ""

echo "✨ Build complete!"
echo ""
echo "Output files:"
ls -lh "${OUT}/"
echo ""
echo "Installation:"
echo "  Chrome/Edge/Arc/Zen: chrome://extensions → Load unpacked → select scratch-wakatime/"
echo "  Firefox:             about:debugging → This Firefox → Load Temporary Add-on → select firefox/manifest.json"
echo "  Safari:              See safari-ext/SAFARI_BUILD_GUIDE.md"
