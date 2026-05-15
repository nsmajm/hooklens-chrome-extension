import { useEffect } from "react";
import { RotateCcw, Moon, Sun, ExternalLink } from "lucide-react";
import { useWebhookStore, listenForSwMessages } from "./store/webhookStore";
import { UrlBar } from "@/components/UrlBar";
import { LiveDot } from "@/components/LiveDot";
import { useDarkMode } from "@/shared/useDarkMode";

export function Popup() {
  const { load, webhookUrl, connected, requests } = useWebhookStore();
  const { dark, toggle: toggleDark } = useDarkMode();

  useEffect(() => {
    void load();
    const unlisten = listenForSwMessages();
    return unlisten;
  }, []);

  async function openInspector() {
    const panelUrl = chrome.runtime.getURL("panel.html");

    // If already open, just focus it
    const wins = await chrome.windows.getAll({ windowTypes: ["popup"] });
    for (const win of wins) {
      const tabs = await chrome.tabs.query({ windowId: win.id });
      if (tabs.some((t) => t.url === panelUrl)) {
        await chrome.windows.update(win.id!, { focused: true });
        window.close();
        return;
      }
    }

    // Restore last saved position, default to top-right corner
    const saved = await chrome.storage.local.get(["window_bounds", "always_on_top"]);
    const b = (saved["window_bounds"] ?? {}) as Record<string, number>;
    const w = b.width  ?? 780;
    const h = b.height ?? 540;

    const win = await chrome.windows.create({
      url: panelUrl,
      type: "popup",
      width:  w,
      height: h,
      left:   b.left ?? (window.screen.availWidth  - w - 20),
      top:    b.top  ?? 20,
    });
    if (win.id != null) {
      await chrome.storage.local.set({ inspector_window_id: win.id });
      if (saved["always_on_top"] === true) {
        try { await chrome.windows.update(win.id, { alwaysOnTop: true }); } catch { /* ignore */ }
      }
    }
    window.close();
  }

  async function generateNewChannel() {
    if (!confirm("Generate a new webhook URL?\nYour existing URL will stop working.")) return;
    await chrome.storage.local.remove(["channel_id", "webhook_requests"]);
    await chrome.runtime.sendMessage({ type: "CLEAR_HISTORY" });
    window.close();
  }

  return (
    <div className="flex w-72 flex-col bg-bg text-tx">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
        <div className="flex items-center gap-2">
          <img src={chrome.runtime.getURL("icons/icon48.png")} className="h-5 w-5 rounded" />
          <span className="text-[13px] font-semibold">HookLens</span>
          <div className="flex items-center gap-1.5">
            <LiveDot connected={connected} />
            <span className="text-[10px] text-tx-faint">{connected ? "Live" : "Offline"}</span>
          </div>
        </div>
        <button
          onClick={toggleDark}
          className="rounded-md p-1 text-tx-faint transition-colors hover:bg-bg-muted hover:text-tx"
        >
          {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* URL */}
      <div className="border-b border-border px-3 py-2.5">
        <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-tx-faint">
          Webhook URL
        </p>
        <UrlBar url={webhookUrl()} connected={connected} />
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <span className="text-[11px] text-tx-muted">
          <span className="font-semibold text-tx">{requests.length}</span> requests received
        </span>
        <button
          onClick={generateNewChannel}
          className="flex items-center gap-1 text-[10px] text-tx-faint transition-colors hover:text-tx"
          title="Generate new channel URL"
        >
          <RotateCcw className="h-3 w-3" />
          New URL
        </button>
      </div>

      {/* Open inspector */}
      <div className="border-t border-border px-3 py-2.5">
        <button
          onClick={openInspector}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2 text-[12px] font-medium text-accent-fg transition-opacity hover:opacity-90"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open Inspector
        </button>
      </div>
    </div>
  );
}
