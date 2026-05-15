import { create } from "zustand";
import {
  MAX_REQUESTS,
  RELAY_BASE_URL,
  STORAGE_KEY_BOOKMARKS,
  STORAGE_KEY_CHANNEL,
  STORAGE_KEY_MAX_REQUESTS,
  STORAGE_KEY_REQUESTS,
} from "@/shared/constants";
import type { SwMessage, WebhookRequest } from "@/shared/types";

interface WebhookStore {
  requests: WebhookRequest[];
  selectedId: string | null;
  newestId: string | null;
  channelId: string;
  relayBase: string;
  connected: boolean;
  bookmarks: Set<string>;
  maxRequests: number;

  load: () => Promise<void>;
  selectRequest: (id: string) => void;
  appendRequest: (req: WebhookRequest) => void;
  clearHistory: () => Promise<void>;
  setConnected: (v: boolean) => void;
  webhookUrl: () => string;
  toggleBookmark: (id: string) => Promise<void>;
}

export const useWebhookStore = create<WebhookStore>((set, get) => ({
  requests: [],
  selectedId: null,
  newestId: null,
  channelId: "",
  relayBase: RELAY_BASE_URL,
  connected: false,
  bookmarks: new Set(),
  maxRequests: MAX_REQUESTS,

  webhookUrl: () => {
    const { relayBase, channelId } = get();
    return channelId ? `${relayBase}/hook/${channelId}` : "";
  },

  load: async () => {
    const stored = await chrome.storage.local.get([
      STORAGE_KEY_REQUESTS,
      STORAGE_KEY_CHANNEL,
      STORAGE_KEY_BOOKMARKS,
      STORAGE_KEY_MAX_REQUESTS,
    ]);
    const requests = ((stored[STORAGE_KEY_REQUESTS] as WebhookRequest[]) ?? []).slice().reverse();
    const channelId = (stored[STORAGE_KEY_CHANNEL] as string) ?? "";
    const bookmarks = new Set<string>((stored[STORAGE_KEY_BOOKMARKS] as string[]) ?? []);
    const maxRequests = (stored[STORAGE_KEY_MAX_REQUESTS] as number) ?? MAX_REQUESTS;

    let connected = false;
    try {
      const status = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
      connected = (status as { connected: boolean }).connected ?? false;
    } catch {
      // SW not ready yet
    }

    set({ requests, channelId, connected, bookmarks, maxRequests });
  },

  selectRequest: (id) => set({ selectedId: id || null }),

  appendRequest: (req) =>
    set((s) => ({
      requests: [req, ...s.requests].slice(0, s.maxRequests),
      selectedId: s.selectedId ?? req.id,
      newestId: req.id,
    })),

  clearHistory: async () => {
    await chrome.runtime.sendMessage({ type: "CLEAR_HISTORY" });
    set({ requests: [], selectedId: null, newestId: null });
  },

  setConnected: (v) => set({ connected: v }),

  toggleBookmark: async (id: string) => {
    const { bookmarks } = get();
    const next = new Set(bookmarks);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set({ bookmarks: next });
    await chrome.storage.local.set({ [STORAGE_KEY_BOOKMARKS]: [...next] });
  },
}));

export function listenForSwMessages(): () => void {
  const handler = (msg: SwMessage) => {
    const store = useWebhookStore.getState();
    if (msg.type === "NEW_REQUEST") store.appendRequest(msg.request);
    else if (msg.type === "CONNECTION_STATUS") store.setConnected(msg.connected);
  };
  chrome.runtime.onMessage.addListener(handler);
  return () => chrome.runtime.onMessage.removeListener(handler);
}
