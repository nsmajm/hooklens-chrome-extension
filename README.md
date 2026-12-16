<p align="center">
  <img src="extension/public/icons/icon128.png" alt="HookLens" width="96" height="96" />
</p>

<h1 align="center">HookLens</h1>

<p align="center">
  Inspect incoming webhooks in real-time, right inside Chrome.<br/>
  Powered by a Cloudflare Worker relay — free tier, zero ops.
</p>

---

## What it does

HookLens is a Chrome extension that gives every webhook a public URL and shows
incoming requests live in a Side Panel — like [webhook.site](https://webhook.site),
but it lives in your browser and uses infrastructure you own.

- **Real-time delivery** over WebSocket — no polling, no refresh.
- **Persistent history** of the last 100 requests per channel.
- **Headers / Body / Raw** tabs with JSON and form-urlencoded pretty-printing.
- **Copy as cURL** for instant replay.
- **Auto-reconnect** via a keep-alive alarm in the service worker.
- **Self-hosted relay** on Cloudflare Workers — your data, your account.

## Architecture

```
External service  →  Cloudflare Worker  →  WebSocket  →  Chrome Extension
(POST /hook/uuid)     (Durable Object)                   (Side Panel)
```

The relay is a single Worker + Durable Object: HTTP `POST /hook/:id` lands in a
ring buffer and is fanned out to any connected WebSocket clients for that channel.

## Quick Start

### 1. Deploy the relay

```bash
cd relay
npm install
npx wrangler login    # one-time
npm run deploy
```

Copy the worker URL, e.g. `https://hooklens-relay.<account>.workers.dev`.

### 2. Build the extension

```bash
cd extension
npm install
npm run build
```

### 3. Load it in Chrome

1. Open `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** → select `extension/dist/`
4. Pin the extension from the toolbar puzzle menu
5. Open the options page and paste your relay URL

### 4. Send a test request

```bash
curl -X POST 'https://hooklens-relay.<account>.workers.dev/hook/<your-uuid>' \
  -H 'Content-Type: application/json' \
  -d '{"event":"test","data":{"amount":1000}}'
```

The request appears instantly in the Side Panel.

## Development

```bash
# Watch-mode build for the extension
cd extension && npm run dev

# Local Worker dev server
cd relay && npm run dev
```

After editing extension code, reload the card at `chrome://extensions/` — the
Side Panel picks up the new build immediately.

## Project Structure

```
hooklens-chrome-extension/
├── extension/      Chrome Extension (Manifest V3, React 19 + Vite + Tailwind)
│   ├── src/
│   │   ├── background/   Service worker — WebSocket + keep-alive alarm
│   │   ├── popup/        Toolbar popup
│   │   ├── panel/        Side Panel inspector (main UI)
│   │   ├── content/      Floating in-page panel
│   │   ├── options/      Settings page
│   │   └── shared/       Types, constants, utilities
│   └── public/           manifest.json, icons, static assets
│
├── relay/          Cloudflare Worker + Durable Object
│   └── src/
│       ├── index.ts      HTTP routing
│       └── channel.ts    Durable Object: WebSocket fan-out + ring buffer
│
├── hosting/        Private auto-update distribution (CRX + update.xml)
└── native-host/    Local update server for dev installs
```

## Distribution

HookLens is designed for self-hosted use. See [`hosting/README.md`](hosting/README.md)
for the auto-update flow using Chrome's `ExtensionInstallForcelist` policy — no
Chrome Web Store, no Developer Mode banner.

## Tech

- **Extension:** React 19, Vite, TailwindCSS, Radix UI, TypeScript
- **Relay:** Cloudflare Workers + Durable Objects, TypeScript
- **Transport:** WebSocket (push) + HTTP POST (ingest)

## License

MIT. See [LICENSE](LICENSE).

