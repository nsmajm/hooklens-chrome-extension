#!/bin/bash
# Run this on each Mac that should have HookLens auto-installed.
# Requires sudo. After running, relaunch Chrome — extension installs automatically.

EXTENSION_ID="EXTENSION_ID_PLACEHOLDER"
UPDATE_URL="https://nsmajm.github.io/hooklens-chrome-extension/update.xml"

PLIST="/Library/Managed Preferences/com.google.Chrome.plist"

sudo /usr/libexec/PlistBuddy -c "Add :ExtensionInstallForcelist array" "$PLIST" 2>/dev/null || true
sudo /usr/libexec/PlistBuddy -c "Add :ExtensionInstallForcelist: string '${EXTENSION_ID};${UPDATE_URL}'" "$PLIST"

echo "Policy set. Relaunch Chrome to auto-install HookLens."
