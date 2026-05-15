#!/bin/bash
# Pull latest code and rebuild the extension.
# After this completes, click "Reload Extension" in the extension's Options page.
#
# Usage:
#   ./update.sh              — pull + rebuild
#   ./update.sh --bump patch — pull + bump version (patch/minor/major) + rebuild

set -e
cd "$(dirname "$0")"

echo "→ Pulling latest code..."
git pull origin main

echo "→ Installing dependencies (if changed)..."
npm install --silent --prefix extension

if [[ "$1" == "--bump" ]]; then
  BUMP="${2:-patch}"
  echo "→ Bumping $BUMP version..."
  cd extension
  npm version "$BUMP" --no-git-tag-version
  NEW_VER=$(node -e "console.log(require('./package.json').version)")
  node -e "
    const fs = require('fs');
    const m = JSON.parse(fs.readFileSync('public/manifest.json', 'utf8'));
    m.version = '$NEW_VER';
    fs.writeFileSync('public/manifest.json', JSON.stringify(m, null, 2) + '\n');
  "
  echo "  Version bumped to $NEW_VER"
  cd ..
fi

echo "→ Building..."
npm run build --prefix extension

echo ""
echo "✓ Build complete. Now click 'Reload Extension' in the extension Options page."
