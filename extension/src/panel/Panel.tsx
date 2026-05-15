import { useEffect, useState, useCallback, useRef } from "react";
import {
  Trash2, Settings, ArrowLeft, Search, X,
  Download, Star, HelpCircle, Moon, Sun,
} from "lucide-react";
import { useWebhookStore, listenForSwMessages } from "@/popup/store/webhookStore";
import { UrlBar } from "@/components/UrlBar";
import { RequestList } from "@/components/RequestList";
import { RequestDetail } from "@/components/RequestDetail";
import { SettingsPanel } from "@/components/SettingsPanel";
import { LiveDot } from "@/components/LiveDot";
import { StatusBadge } from "@/components/StatusBadge";
import { useDarkMode } from "@/shared/useDarkMode";
import { cn } from "@/shared/utils";

const NARROW = 600;
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

const SHORTCUTS = [
  { keys: "⌘F / Ctrl+F", desc: "Focus search" },
  { keys: "↑ / ↓",       desc: "Navigate list" },
  { keys: "Esc",          desc: "Clear search / deselect" },
  { keys: "⌘K / Ctrl+K", desc: "Clear all requests" },
];

export function Panel() {
  const {
    load, requests, selectedId, newestId,
    selectRequest, clearHistory, connected, webhookUrl,
    bookmarks, toggleBookmark,
  } = useWebhookStore();
  const { dark, toggle: toggleDark } = useDarkMode();

  const [width,         setWidth]         = useState(window.innerWidth);
  const [search,        setSearch]        = useState("");
  const [methodFilter,  setMethodFilter]  = useState<string | null>(null);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showSettings,  setShowSettings]  = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void load();
    const unlisten = listenForSwMessages();
    const obs = new ResizeObserver(() => setWidth(window.innerWidth));
    obs.observe(document.documentElement);
    return () => { unlisten(); obs.disconnect(); };
  }, []);

  function exportAll() {
    const data = JSON.stringify(filtered, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `webhooks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filtered = requests.filter((r) => {
    if (showBookmarks && !bookmarks.has(r.id)) return false;
    if (methodFilter && r.method.toUpperCase() !== methodFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        r.path.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q) ||
        r.method.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selected = filtered.find((r) => r.id === selectedId)
    ?? (selectedId ? null : filtered[0] ?? null);

  // ── Keyboard navigation ────────────────────────────────────────────────────
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "f") {
      e.preventDefault();
      searchRef.current?.focus();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      void clearHistory();
      return;
    }
    if (e.key === "Escape") {
      if (document.activeElement === searchRef.current) {
        setSearch("");
        searchRef.current?.blur();
      } else {
        selectRequest("");
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (document.activeElement === searchRef.current) return;
      e.preventDefault();
      const idx = filtered.findIndex((r) => r.id === selectedId);
      const next = e.key === "ArrowDown"
        ? Math.min(idx + 1, filtered.length - 1)
        : Math.max(idx - 1, 0);
      if (filtered[next]) selectRequest(filtered[next].id);
    }
  }, [filtered, selectedId, selectRequest, clearHistory]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const narrow     = width < NARROW;
  const showDetail = narrow && selected !== null;

  if (showSettings) {
    return <SettingsPanel onClose={() => setShowSettings(false)} />;
  }

  return (
    <div className="flex h-screen flex-col bg-bg text-tx overflow-hidden">

      {/* ── Top bar ── */}
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border px-2 py-1.5">
        {showDetail ? (
          <>
            <button onClick={() => selectRequest("")}
              className="rounded p-1 text-tx-muted hover:text-tx transition-colors">
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <span className="flex-1 min-w-0 truncate text-[11px] font-medium text-tx-muted">
              {selected?.method} {selected?.path}
            </span>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1.5 shrink-0 font-semibold text-[12px]">
              <img src={chrome.runtime.getURL("icons/icon48.png")} className="h-4 w-4 rounded" />
              <span>HookLens</span>
              <LiveDot connected={connected} />
            </div>
            <div className="flex-1 min-w-0">
              <UrlBar url={webhookUrl()} connected={connected} />
            </div>
          </>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          {!showDetail && requests.length > 0 && (
            <span className="text-[10px] text-tx-faint tabular-nums mr-0.5">{filtered.length}/{requests.length}</span>
          )}
          {!showDetail && filtered.length > 0 && (
            <button onClick={exportAll} title="Export filtered requests as JSON"
              className="rounded p-1 text-tx-faint hover:bg-bg-muted hover:text-tx transition-colors">
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
          <button onClick={() => void clearHistory()} disabled={requests.length === 0}
            title="Clear all (⌘K)" className="rounded p-1 text-tx-faint hover:bg-bg-muted hover:text-rose-400 disabled:opacity-30 transition-colors">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <div className="relative">
            <button
              onClick={() => setShowShortcuts((v) => !v)}
              title="Keyboard shortcuts"
              className={cn(
                "rounded p-1 transition-colors",
                showShortcuts ? "bg-bg-muted text-tx" : "text-tx-faint hover:bg-bg-muted hover:text-tx"
              )}>
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            {showShortcuts && (
              <div className="absolute right-0 top-full z-50 mt-1 w-52 rounded-lg border border-border bg-bg shadow-lg p-2">
                <p className="mb-1.5 text-[10px] font-semibold text-tx-muted uppercase tracking-wide">Shortcuts</p>
                {SHORTCUTS.map(({ keys, desc }) => (
                  <div key={keys} className="flex items-center justify-between py-0.5">
                    <span className="text-[10px] text-tx-faint">{desc}</span>
                    <kbd className="rounded bg-bg-muted px-1 py-0.5 font-mono text-[9px] text-tx-muted">{keys}</kbd>
                  </div>
                ))}
                <button
                  onClick={() => setShowShortcuts(false)}
                  className="mt-1.5 w-full rounded text-[10px] text-tx-faint hover:text-tx transition-colors"
                >
                  Close
                </button>
              </div>
            )}
          </div>
          <button onClick={toggleDark} title="Toggle dark mode"
            className="rounded p-1 text-tx-faint hover:bg-bg-muted hover:text-tx transition-colors">
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button onClick={() => setShowSettings(true)} title="Settings"
            className="rounded p-1 text-tx-faint hover:bg-bg-muted hover:text-tx transition-colors">
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ── Search + method filter ── */}
      {!showDetail && (
        <div className="shrink-0 border-b border-border px-2 py-1.5 space-y-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-tx-faint" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search path or body… (⌘F)"
              className={cn(
                "w-full rounded-md border border-border bg-bg-subtle py-1 pl-6 pr-6",
                "text-[11px] text-tx placeholder:text-tx-faint",
                "focus:border-accent/60 focus:outline-none focus:ring-1 focus:ring-accent/30"
              )}
            />
            {search && (
              <button onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-tx-faint hover:text-tx">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex gap-1 flex-wrap">
            <button
              onClick={() => { setMethodFilter(null); setShowBookmarks(false); }}
              className={cn(
                "rounded px-2 py-0.5 text-[10px] font-medium transition-colors",
                methodFilter === null && !showBookmarks
                  ? "bg-accent text-accent-fg"
                  : "bg-bg-muted text-tx-faint hover:text-tx"
              )}
            >
              All
            </button>
            <button
              onClick={() => { setShowBookmarks((v) => !v); setMethodFilter(null); }}
              className={cn(
                "flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors",
                showBookmarks ? "bg-amber-400/20 text-amber-400" : "bg-bg-muted text-tx-faint hover:text-tx"
              )}
            >
              <Star className="h-2.5 w-2.5" fill={showBookmarks ? "currentColor" : "none"} />
              <span>{bookmarks.size}</span>
            </button>
            {METHODS.map((m) => {
              const count = requests.filter((r) => r.method.toUpperCase() === m).length;
              if (count === 0) return null;
              return (
                <button
                  key={m}
                  onClick={() => { setMethodFilter(methodFilter === m ? null : m); setShowBookmarks(false); }}
                  className={cn(
                    "flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors",
                    methodFilter === m
                      ? "bg-accent text-accent-fg"
                      : "bg-bg-muted text-tx-faint hover:text-tx"
                  )}
                >
                  <StatusBadge method={m} />
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Main area ── */}
      {narrow ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {showDetail
            ? <RequestDetail request={selected!} />
            : (
              <div className="flex-1 overflow-y-auto bg-bg-subtle">
                <RequestList
                  requests={filtered}
                  selectedId={selected?.id ?? null}
                  newestId={newestId}
                  onSelect={selectRequest}
                  search={search}
                  bookmarkedIds={bookmarks}
                  onBookmark={(id) => void toggleBookmark(id)}
                />
              </div>
            )
          }
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex w-52 shrink-0 flex-col border-r border-border overflow-y-auto bg-bg-subtle">
            <RequestList
              requests={filtered}
              selectedId={selected?.id ?? null}
              newestId={newestId}
              onSelect={selectRequest}
              search={search}
              bookmarkedIds={bookmarks}
              onBookmark={(id) => void toggleBookmark(id)}
            />
          </div>

          <div className="min-w-0 flex-1 overflow-hidden bg-bg">
            {selected ? (
              <RequestDetail request={selected} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <span className="text-2xl">🪝</span>
                <p className="text-[12px] font-medium text-tx-muted">
                  {requests.length === 0 ? "Waiting for webhooks" : "No results"}
                </p>
                <p className="text-[11px] text-tx-faint">
                  {requests.length === 0
                    ? "Point your service at the URL above"
                    : "Try a different search or filter"}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
