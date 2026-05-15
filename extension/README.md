# HookLens — Chrome Extension

Receive and inspect incoming webhooks in real-time, directly inside Chrome. A floating panel appears on every page; click the tab on the right edge of your screen to open it.

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18 or later |
| npm | 9 or later |
| Google Chrome | 114 or later |

## Installation

### 1. Get the source

```bash
git clone https://github.com/your-org/webhook-inspector.git
cd webhook-inspector/extension
```

### 2. Install dependencies

```bash
npm install
```

### 3. Build the extension

```bash
npm run build
```

This produces a `dist/` folder inside `extension/`.

### 4. Load into Chrome

1. Open **Chrome** and navigate to `chrome://extensions/`
2. Enable the **Developer mode** toggle (top-right corner)
3. Click **Load unpacked**
4. Select the `extension/dist/` folder
5. The extension installs and its icon appears in the toolbar

> **Tip:** Pin the extension by clicking the puzzle-piece icon in the toolbar and pinning "HookLens".

### 5. Configure the relay URL (first time only)

1. Click the extension icon to open the popup
2. Your webhook URL is shown at the top — copy it
3. To change the relay server, click the **Settings** gear icon inside the panel and update **Relay base URL**

The default relay is the shared Cloudflare Worker at `https://webhook-inspector-relay.workers.dev`. You can deploy your own (see [Relay setup](#relay-setup-optional)).

## Using the extension

| Action | How |
|--------|-----|
| Open / close panel | Click the tab on the right edge of any page, or click the toolbar icon |
| Move the panel | Drag the header bar |
| Resize the panel | Drag the handle in the bottom-right corner |
| Toggle dark / light mode | Click the moon / sun button in the panel header |
| Inspect a request | Click any row in the request list |
| Copy as cURL | Open a request → **Copy cURL** button |
| Edit & replay | Open a request → **Edit & Replay** tab |
| Export request | Open a request → **Export JSON** button |
| Bookmark a request | Hover a row → click the star icon |
| Search requests | Type in the search box at the top of the panel |
| Clear history | Press `⌘K` (Mac) / `Ctrl+K` (Windows/Linux) inside the panel |
| Open settings | Click the gear icon in the panel toolbar |

## Updating the extension

After pulling new code, rebuild and reload:

```bash
cd extension
git pull
npm install        # only needed if dependencies changed
npm run build
```

Then go to `chrome://extensions/` and click the **reload icon** (circular arrow) on the HookLens card. The panel picks up the new build immediately.

Alternatively, use the built-in update button inside **Settings → Check for update** (requires the local update server to be running — see below).

### Local update server (optional)

The in-panel "Check for update" button talks to a small Node.js server:

```bash
cd native-host
node update-server.js
```

The server runs on `http://localhost:7777`. Once it is running, open the panel, go to Settings, and click **Check for update**. Build output streams live into the panel.

## Development (watch mode)

Vite rebuilds on every file save:

```bash
npm run dev
```

After each rebuild, go to `chrome://extensions/` and click the reload icon to pick up the changes.

## Relay setup (optional)

The extension works out of the box with the shared relay. To run your own:

```bash
cd ../relay
npm install
npx wrangler login    # one-time Cloudflare login
npm run deploy
```

Copy the deployed Worker URL and paste it into **Settings → Relay base URL** inside the panel.

## Project structure

```
extension/
├── public/
│   ├── manifest.json       # Chrome extension manifest (MV3)
│   └── icons/              # Extension icons
├── src/
│   ├── background/         # Service worker — WebSocket + keep-alive
│   ├── content/            # Content scripts injected into every page
│   │   ├── index.ts        # Floating panel + FAB button
│   │   └── autofill.ts     # Auto-fills webhook URL into webhook inputs
│   ├── popup/              # Toolbar popup
│   ├── panel/              # Main inspector panel (React)
│   ├── embedded/           # Embedded latest-request view (iframe)
│   ├── options/            # Options page
│   ├── components/         # Shared React components
│   └── shared/             # Types, constants, utilities, hooks
├── embedded.html           # Entry HTML for embedded iframe
├── popup.html
├── panel.html
├── options.html
└── dist/                   # Built output — load this folder in Chrome
```

## Troubleshooting

**Panel does not appear on a page**
- Make sure the extension is enabled on `chrome://extensions/`
- Reload the tab after installing for the first time
- Check that the page URL matches the manifest `content_scripts` patterns (all `http://` and `https://` URLs are covered by default)

**Webhook URL is not auto-filled**
- The autofill only triggers on `<input>` elements whose `placeholder`, `name`, `id`, or `aria-label` contains the word "webhook"
- Reload the page after the extension is first installed

**"Update server offline" in Settings**
- Start the server: `node native-host/update-server.js`
- The server must be running on port 7777 on your local machine

**Panel state resets after a page reload**
- Panel open/closed state is persisted in `chrome.storage.local` and survives reloads
- If it still resets, reload the extension from `chrome://extensions/` and try again
