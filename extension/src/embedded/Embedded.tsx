import { useEffect, useState } from "react";
import { RequestDetail } from "@/components/RequestDetail";
import { LiveDot } from "@/components/LiveDot";
import { useDarkMode } from "@/shared/useDarkMode";
import type { WebhookRequest } from "@/shared/types";

const STORAGE_KEY_REQUESTS = "webhook_requests";

export function Embedded() {
  useDarkMode();

  const [latest,    setLatest]    = useState<WebhookRequest | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Load latest request
    chrome.storage.local.get(STORAGE_KEY_REQUESTS).then((v) => {
      const reqs = (v[STORAGE_KEY_REQUESTS] as WebhookRequest[]) ?? [];
      if (reqs.length) setLatest(reqs[reqs.length - 1]);
    });

    // Get connection status
    chrome.runtime.sendMessage({ type: "GET_STATUS" }).then((s) => {
      setConnected((s as { connected: boolean })?.connected ?? false);
    }).catch(() => {});

    // Live updates
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== "local") return;
      if (changes[STORAGE_KEY_REQUESTS]) {
        const reqs = (changes[STORAGE_KEY_REQUESTS].newValue as WebhookRequest[]) ?? [];
        if (reqs.length) setLatest(reqs[reqs.length - 1]);
      }
    };
    const onMessage = (msg: { type: string; connected?: boolean }) => {
      if (msg.type === "CONNECTION_STATUS") setConnected(msg.connected ?? false);
    };
    chrome.storage.onChanged.addListener(onChanged);
    chrome.runtime.onMessage.addListener(onMessage);
    return () => {
      chrome.storage.onChanged.removeListener(onChanged);
      chrome.runtime.onMessage.removeListener(onMessage);
    };
  }, []);

  return (
    <div className="flex h-screen flex-col bg-bg text-tx overflow-hidden">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-1.5">
        <LiveDot connected={connected} />
        <span className="flex-1 truncate font-mono text-[10px] text-tx-faint">
          {latest ? `Latest — ${latest.method} ${latest.path}` : "Waiting for webhooks…"}
        </span>
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {latest ? (
          <RequestDetail request={latest} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center px-4">
            <span className="text-2xl">🪝</span>
            <p className="text-[12px] font-medium text-tx-muted">No webhooks yet</p>
            <p className="text-[11px] text-tx-faint">Point your service at the webhook URL</p>
          </div>
        )}
      </div>
    </div>
  );
}
