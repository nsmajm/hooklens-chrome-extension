# HookLens — Internal Distribution

No Chrome Web Store. No Developer Mode. One-time setup per machine.

---

## How it works

Chrome has a built-in policy (`ExtensionInstallForcelist`) that lets an admin
force-install extensions from a private URL. Once the policy is set, Chrome
installs the extension silently and keeps it updated automatically.

```
GitHub Pages (hooklens-chrome-extension repo, /hosting folder)
        ↓  hosts hooklens.crx + update.xml
Chrome policy on each machine  →  Chrome polls update.xml  →  auto-installs
```

---

## One-time setup

### 1. Build and pack the extension

```bash
cd ~/projects/webhook-inspector
bash hosting/pack-and-deploy.sh
```

The first run will:
- Build the extension (`npm run build`)
- Pack it as a `.crx` (Chrome generates `hosting/hooklens.pem` — **keep it safe; it's gitignored**)
- Bump the version in `hosting/update.xml`

### 2. Enable GitHub Pages

In the `hooklens-chrome-extension` repo on GitHub:

**Settings → Pages → Source:** `main` branch, folder: `/hosting`.

Your update URL will be:
`https://nsmajm.github.io/hooklens-chrome-extension/update.xml`

### 3. Get the extension ID

After the first pack, open `chrome://extensions`, enable Developer Mode,
click **Load unpacked** → select `extension/dist/`.

The ID shown (e.g. `abcdefghijklmnopabcdefghijklmnop`) is your extension ID —
it is derived from `hooklens.pem` and never changes as long as you keep the key.

### 4. Fill in the extension ID placeholders

Replace `EXTENSION_ID_PLACEHOLDER` in:
- `hosting/update.xml`
- `hosting/set-policy-mac.sh`
- `hosting/set-policy-windows.reg`

The hosting URLs are already set to `nsmajm.github.io/hooklens-chrome-extension`.

Then commit and push.

---

## Install on each teammate's machine

### macOS

```bash
# Copy set-policy-mac.sh to their machine, then:
sudo bash set-policy-mac.sh
# Relaunch Chrome — HookLens appears automatically, no Developer Mode needed.
```

### Windows

Double-click `set-policy-windows.reg` → Accept prompt → Relaunch Chrome.

---

## Releasing updates

1. Bump `"version"` in `extension/public/manifest.json` (e.g. `"1.0.1"`)
2. Run:
   ```bash
   bash hosting/pack-and-deploy.sh
   ```
3. Done. Chrome checks for updates every ~5 hours and installs automatically.

---

## Files in this directory

| File | Purpose |
|---|---|
| `hooklens.crx` | Packed extension (generated each release) |
| `hooklens.pem` | Signing key — **gitignored, never share or lose this** |
| `update.xml` | Chrome update manifest — served from GitHub Pages |
| `set-policy-mac.sh` | One-command policy install for macOS |
| `set-policy-windows.reg` | Registry file for Windows policy install |
| `pack-and-deploy.sh` | Build → pack → deploy script |
