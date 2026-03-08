#!/bin/bash
# Build script for F1X Spoiler Free extension
# Packages the extension for Chrome and Firefox

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/dist"

echo "Building F1X Spoiler Free..."

# Clean
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"

# Files to include (excluding build artifacts and dev files)
FILES=(
  "background/service-worker.js"
  "content/content-script.js"
  "content/content-style.css"
  "popup/popup.html"
  "popup/popup.js"
  "popup/popup.css"
  "icons/icon16.png"
  "icons/icon48.png"
  "icons/icon128.png"
)

# ---- Chrome build ----
echo "Packaging Chrome extension..."
CHROME_DIR="$BUILD_DIR/chrome"
mkdir -p "$CHROME_DIR"

cp "$SCRIPT_DIR/manifest.json" "$CHROME_DIR/manifest.json"
for f in "${FILES[@]}"; do
  mkdir -p "$CHROME_DIR/$(dirname "$f")"
  cp "$SCRIPT_DIR/$f" "$CHROME_DIR/$f"
done

cd "$CHROME_DIR"
zip -r "$BUILD_DIR/f1x-spoiler-free-chrome.zip" . -x ".*"
echo "  -> dist/f1x-spoiler-free-chrome.zip"

# ---- Firefox build ----
echo "Packaging Firefox extension..."
FIREFOX_DIR="$BUILD_DIR/firefox"
mkdir -p "$FIREFOX_DIR"

cp "$SCRIPT_DIR/manifest.firefox.json" "$FIREFOX_DIR/manifest.json"
for f in "${FILES[@]}"; do
  mkdir -p "$FIREFOX_DIR/$(dirname "$f")"
  cp "$SCRIPT_DIR/$f" "$FIREFOX_DIR/$f"
done

cd "$FIREFOX_DIR"
zip -r "$BUILD_DIR/f1x-spoiler-free-firefox.zip" . -x ".*"
echo "  -> dist/f1x-spoiler-free-firefox.zip"

echo ""
echo "Done! Extension packages:"
echo "  Chrome:  $BUILD_DIR/f1x-spoiler-free-chrome.zip"
echo "  Firefox: $BUILD_DIR/f1x-spoiler-free-firefox.zip"
echo ""
echo "To load in Chrome:"
echo "  1. Go to chrome://extensions"
echo "  2. Enable 'Developer mode'"
echo "  3. Click 'Load unpacked' and select: $CHROME_DIR"
echo ""
echo "To load in Firefox:"
echo "  1. Go to about:debugging#/runtime/this-firefox"
echo "  2. Click 'Load Temporary Add-on'"
echo "  3. Select manifest.json from: $FIREFOX_DIR"
