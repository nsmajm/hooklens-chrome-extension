// Update RELAY_BASE_URL after deploying the Cloudflare Worker
export const RELAY_BASE_URL =
  (import.meta.env.VITE_RELAY_URL as string | undefined) ??
  "https://webhook-inspector-relay.workers.dev";
export const MAX_REQUESTS = 100;
export const STORAGE_KEY_REQUESTS = "webhook_requests";
export const STORAGE_KEY_CHANNEL = "channel_id";
export const STORAGE_KEY_BOOKMARKS = "bookmarked_ids";
export const STORAGE_KEY_MAX_REQUESTS = "max_requests";
export const ALARM_KEEPALIVE = "keepAlive";
