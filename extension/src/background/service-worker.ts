import { v4 as uuidv4 } from "uuid";
import {
  ALARM_KEEPALIVE,
  MAX_REQUESTS,
  RELAY_BASE_URL,
  STORAGE_KEY_CHANNEL,
  STORAGE_KEY_MAX_REQUESTS,
  STORAGE_KEY_REQUESTS,
} from "@/shared/constants";
import type { PopupToSw, SwMessage, WebhookRequest } from "@/shared/types";

let ws: WebSocket | null = null;
let reconnectDelay = 1000;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let channelId = "";

// ── Init ─────────────────────────────────────────────────────────────────────

async function init(): Promise<void> {
  const stored = await chrome.storage.local.get(STORAGE_KEY_CHANNEL);
  if (stored[STORAGE_KEY_CHANNEL]) {
    channelId = stored[STORAGE_KEY_CHANNEL] as string;
  } else {
    channelId = uuidv4();
    await chrome.storage.local.set({ [STORAGE_KEY_CHANNEL]: channelId });
  }
  connectWebSocket();
}

// ── WebSocket ─────────────────────────────────────────────────────────────────

function connectWebSocket(): void {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;

  const url = `${RELAY_BASE_URL.replace(/^http/, "ws")}/ws/${channelId}`;
  ws = new WebSocket(url);

  ws.onopen = () => {
    reconnectDelay = 1000;
    broadcast({ type: "CONNECTION_STATUS", connected: true });
  };

  ws.onmessage = async (evt: MessageEvent<string>) => {
    try {
      const msg = JSON.parse(evt.data as string) as
        | { type: "history"; requests: WebhookRequest[] }
        | { type: "request"; data: WebhookRequest }
        | { type: "pong" };

      if (msg.type === "history") {
        await appendRequests(msg.requests, true);
      } else if (msg.type === "request") {
        await appendRequests([msg.data], false);
        broadcast({ type: "NEW_REQUEST", request: msg.data });
        await showNotification(msg.data);
      }
    } catch {
      // ignore parse errors
    }
  };

  ws.onclose = () => {
    ws = null;
    broadcast({ type: "CONNECTION_STATUS", connected: false });
    scheduleReconnect();
  };

  ws.onerror = () => {
    ws?.close();
  };
}

function scheduleReconnect(): void {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectWebSocket();
  }, reconnectDelay);
  reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
}

// ── Storage ───────────────────────────────────────────────────────────────────

async function appendRequests(incoming: WebhookRequest[], isHistory: boolean): Promise<void> {
  const stored = await chrome.storage.local.get([STORAGE_KEY_REQUESTS, STORAGE_KEY_MAX_REQUESTS]);
  const existing = (stored[STORAGE_KEY_REQUESTS] as WebhookRequest[]) ?? [];
  const maxReqs = (stored[STORAGE_KEY_MAX_REQUESTS] as number) ?? MAX_REQUESTS;

  const combined = isHistory
    ? [...incoming, ...existing.filter((r) => !incoming.some((i) => i.id === r.id))]
    : [...existing, ...incoming];

  const trimmed = combined.slice(-maxReqs);
  await chrome.storage.local.set({ [STORAGE_KEY_REQUESTS]: trimmed });
}

async function clearHistory(): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY_REQUESTS]: [] });
}

// ── Notification ──────────────────────────────────────────────────────────────

async function showNotification(req: WebhookRequest): Promise<void> {
  const iconUrl = chrome.runtime.getURL("icons/icon48.png");
  chrome.notifications.create({
    type: "basic",
    iconUrl,
    title: `Webhook: ${req.method}`,
    message: req.path,
    silent: true,
  });
}

// ── Broadcast to UI pages ─────────────────────────────────────────────────────

function broadcast(msg: SwMessage): void {
  chrome.runtime.sendMessage(msg).catch(() => {
    // no listeners open — that's fine
  });
}

// ── Event listeners ───────────────────────────────────────────────────────────

self.addEventListener("install", () => {
  void skipWaiting();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
self.addEventListener("activate", (evt: any) => {
  (evt as ExtendableEvent).waitUntil(clients.claim());
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(ALARM_KEEPALIVE, { periodInMinutes: 0.33 });
  void init();
});

chrome.runtime.onStartup.addListener(() => {
  void init();
  void maybeAutoOpen();
});

async function maybeAutoOpen(): Promise<void> {
  const stored = await chrome.storage.local.get(["auto_open", "window_bounds"]);
  if (!stored["auto_open"]) return;

  const panelUrl = chrome.runtime.getURL("panel.html");

  // Don't open a second window if one is already there
  const existing = await chrome.windows.getAll({ windowTypes: ["popup"] });
  for (const win of existing) {
    const tabs = await chrome.tabs.query({ windowId: win.id });
    if (tabs.some((t) => t.url === panelUrl)) return;
  }

  const b = (stored["window_bounds"] ?? {}) as Record<string, number>;
  const w = b.width  ?? 780;
  const h = b.height ?? 540;

  const win = await chrome.windows.create({
    url: panelUrl,
    type: "popup",
    width:  w,
    height: h,
    left:   b.left ?? 20,
    top:    b.top  ?? 20,
  });

  if (win.id != null) {
    await chrome.storage.local.set({ inspector_window_id: win.id });
  }
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_KEEPALIVE) {
    if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
      if (channelId) connectWebSocket();
      else void init();
    } else if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "ping" }));
    }
  }
});

chrome.runtime.onMessage.addListener((msg: PopupToSw, _sender, sendResponse) => {
  if (msg.type === "CLEAR_HISTORY") {
    void clearHistory().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "GET_STATUS") {
    sendResponse({ connected: ws?.readyState === WebSocket.OPEN, channelId });
    return false;
  }
});

// Save window position whenever the inspector popup is moved or resized
chrome.windows.onBoundsChanged.addListener((win) => {
  if (win.type !== "popup") return;
  void chrome.storage.local.set({
    window_bounds: { left: win.left, top: win.top, width: win.width, height: win.height },
  });
});


// Start immediately (handles the case where SW was woken by an alarm without onStartup firing)
void init();
