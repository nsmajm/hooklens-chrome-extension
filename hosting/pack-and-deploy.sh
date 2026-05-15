#!/bin/bash
# Run from the repo root.
# Each release: bump version in extension/public/manifest.json, then run this script.
# Requirements: Chrome installed at the default path (macOS), git remote configured.

set -e

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EXT_DIR="$ROOT_DIR/extension"
HOSTING_DIR="$ROOT_DIR/hosting"
DIST_DIR="$EXT_DIR/dist"

echo "→ Building extension..."
cd "$EXT_DIR"
npm run build
cd "$ROOT_DIR"

echo "→ Packing .crx..."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
KEY_FILE="$HOSTING_DIR/hooklens.pem"

if [ ! -f "$KEY_FILE" ]; then
  echo "  No .pem found — Chrome will generate one. It will be saved to $HOSTING_DIR/hooklens.pem (keep secret)."
fi

"$CHROME" \
  --pack-extension="$DIST_DIR" \
  --pack-extension-key="$KEY_FILE" \
  --no-message-box 2>/dev/null || true

if [ -f "${DIST_DIR}.crx" ]; then
  mv "${DIST_DIR}.crx" "$HOSTING_DIR/hooklens.crx"
  echo "  .crx written to hosting/hooklens.crx"
else
  echo "  ERROR: .crx not found at ${DIST_DIR}.crx — check Chrome output"
  exit 1
fi

if [ -f "${DIST_DIR}.pem" ] && [ ! -f "$KEY_FILE" ]; then
  mv "${DIST_DIR}.pem" "$KEY_FILE"
  echo "  .pem saved to hosting/hooklens.pem (DO NOT commit — already gitignored)"
fi

VERSION=$(node -e "console.log(require('$EXT_DIR/public/manifest.json').version)")
echo ""
echo "→ Version: $VERSION"

sed -i '' "s/version='[^']*'/version='$VERSION'/" "$HOSTING_DIR/update.xml"
echo "  update.xml version bumped to $VERSION"

echo ""
echo "→ Committing and pushing release..."
cd "$ROOT_DIR"
git add hosting/hooklens.crx hosting/update.xml
git commit -m "Release v$VERSION"
git push

echo ""
echo "✓ Done. Chrome will auto-update on all managed machines within ~5 hours."
echo "  GitHub Pages must be configured to serve from /hosting on main."
