import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { useDarkMode } from "@/shared/useDarkMode";
import { MAX_REQUESTS, RELAY_BASE_URL } from "@/shared/constants";
import { cn } from "@/shared/utils";

const STORAGE_KEY_RELAY        = "relay_base_url";
const STORAGE_KEY_MAX_REQUESTS = "max_requests";
const UPDATE_SERVER            = "http://localhost:7777";

type ServerStatus = "unknown" | "online" | "offline";
type BuildStatus  = "idle" | "running" | "success" | "failed";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-medium text-tx-muted">{label}</label>
      {children}
      {hint && <p className="mt-0.5 text-[10px] text-tx-faint">{hint}</p>}
    </div>
  );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { dark, toggle: toggleDark } = useDarkMode();

  const [relayUrl,    setRelayUrl]    = useState(RELAY_BASE_URL);
  const [autoOpen,    setAutoOpen]    = useState(false);
  const [maxRequests, setMaxRequests] = useState(MAX_REQUESTS);
  const [saved,       setSaved]       = useState(false);

  const [serverStatus, setServerStatus] = useState<ServerStatus>("unknown");
  const [buildStatus,  setBuildStatus]  = useState<BuildStatus>("idle");
  const [buildLines,   setBuildLines]   = useState<string[]>([]);
  const [reloading,    setReloading]    = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chrome.storage.sync.get(STORAGE_KEY_RELAY).then((v) => {
      if (v[STORAGE_KEY_RELAY]) setRelayUrl(v[STORAGE_KEY_RELAY] as string);
    });
    chrome.storage.local.get(["auto_open", STORAGE_KEY_MAX_REQUESTS]).then((v) => {
      setAutoOpen(v["auto_open"] === true);
      if (v[STORAGE_KEY_MAX_REQUESTS]) setMaxRequests(v[STORAGE_KEY_MAX_REQUESTS] as number);
    });
    checkServer();
  }, []);

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [buildLines]);

  async function checkServer() {
    setServerStatus("unknown");
    try {
      const res = await fetch(`${UPDATE_SERVER}/health`, { signal: AbortSignal.timeout(2000) });
      setServerStatus(res.ok ? "online" : "offline");
    } catch {
      setServerStatus("offline");
    }
  }

  async function save() {
    await Promise.all([
      chrome.storage.sync.set({ [STORAGE_KEY_RELAY]: relayUrl }),
      chrome.storage.local.set({ auto_open: autoOpen, [STORAGE_KEY_MAX_REQUESTS]: maxRequests }),
    ]);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function runUpdate() {
    setBuildStatus("running");
    setBuildLines([]);
    let exitCode = 1;
    try {
      const res = await fetch(`${UPDATE_SERVER}/update`, { method: "POST" });
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop()!;
        for (const chunk of parts) {
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            const msg = JSON.parse(line.slice(6)) as {
              output?: string; done?: boolean; exitCode?: number; error?: string;
            };
            if (msg.output) setBuildLines((p) => [...p, msg.output!]);
            if (msg.error)  setBuildLines((p) => [...p, `Error: ${msg.error!}`]);
            if (msg.done)   exitCode = msg.exitCode ?? 1;
          }
        }
      }
    } catch (e) {
      setBuildLines((p) => [...p, `Could not reach update server: ${String(e)}`]);
      setBuildStatus("failed");
      return;
    }
    setBuildStatus(exitCode === 0 ? "success" : "failed");
  }

  function reloadExtension() {
    setReloading(true);
    setTimeout(() => chrome.runtime.reload(), 500);
  }

  const inputCls = cn(
    "w-full rounded border border-border bg-bg-subtle px-2 py-1 text-[11px] text-tx",
    "focus:border-accent/60 focus:outline-none focus:ring-1 focus:ring-accent/30"
  );

  return (
    <div className="flex h-full flex-col bg-bg text-tx">

      {/* Header */}
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-2 py-1.5">
        <button
          onClick={onClose}
          className="rounded p-1 text-tx-muted hover:text-tx transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <span className="flex-1 text-[12px] font-semibold">Settings</span>
        <button onClick={toggleDark} className="rounded p-1 text-tx-faint hover:bg-bg-muted hover:text-tx transition-colors">
          {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">

        {/* Connection */}
        <section>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-tx-faint">Connection</p>
          <Field label="Relay base URL" hint="URL of your deployed Cloudflare Worker.">
            <input
              type="url"
              value={relayUrl}
              onChange={(e) => setRelayUrl(e.target.value)}
              className={cn(inputCls, "font-mono")}
              placeholder="https://webhook-inspector-relay.workers.dev"
            />
          </Field>
        </section>

        {/* Behaviour */}
        <section>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-tx-faint">Behaviour</p>
          <div className="space-y-3">
            <Field label="Max requests to keep" hint="Older requests are dropped once this limit is reached (10–500).">
              <input
                type="number"
                min={10}
                max={500}
                value={maxRequests}
                onChange={(e) => setMaxRequests(Math.max(10, Math.min(500, Number(e.target.value))))}
                className={cn(inputCls, "w-24")}
              />
            </Field>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={autoOpen}
                onChange={(e) => setAutoOpen(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-border accent-accent"
              />
              <span className="text-[11px] text-tx-muted">Auto-open inspector when Chrome starts</span>
            </label>
          </div>
        </section>

        <button
          onClick={save}
          className={cn(
            "rounded-md border px-3 py-1.5 text-[11px] font-medium transition-colors",
            saved
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              : "border-accent/40 bg-accent-subtle text-accent hover:bg-accent hover:text-accent-fg"
          )}
        >
          {saved ? "✓ Saved" : "Save changes"}
        </button>

        <hr className="border-border" />

        {/* Update */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-tx-faint">Update extension</p>
            <div className="flex items-center gap-1.5">
              <span className={cn(
                "h-1.5 w-1.5 rounded-full",
                serverStatus === "online"  ? "bg-emerald-400" :
                serverStatus === "offline" ? "bg-rose-400"    : "bg-tx-faint"
              )} />
              <span className="text-[10px] text-tx-faint">
                {serverStatus === "online"  ? "Server running" :
                 serverStatus === "offline" ? "Server offline" : "Checking…"}
              </span>
              <button onClick={checkServer} className="text-[10px] text-accent hover:underline">↺</button>
            </div>
          </div>

          {serverStatus === "offline" && (
            <div className="mb-2 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-2">
              <p className="mb-1 text-[10px] font-medium text-amber-400">Start the update server first:</p>
              <code className="block text-[10px] text-amber-300 font-mono">node native-host/update-server.js</code>
              <p className="mt-0.5 text-[10px] text-tx-faint">
                Or run <code className="font-mono">native-host/start.sh</code> to keep it in the background.
              </p>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={runUpdate}
              disabled={buildStatus === "running" || serverStatus !== "online"}
              className={cn(
                "rounded-md border px-3 py-1.5 text-[11px] font-medium transition-colors",
                "border-border bg-bg-subtle text-tx-muted hover:border-accent/40 hover:bg-accent-subtle hover:text-accent",
                "disabled:opacity-40"
              )}
            >
              {buildStatus === "running" ? "Building…" : "Check for update"}
            </button>

            {buildStatus === "success" && (
              <button
                onClick={reloadExtension}
                disabled={reloading}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-[11px] font-medium transition-colors",
                  "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
                  "hover:bg-emerald-500/20 disabled:opacity-50"
                )}
              >
                {reloading ? "Reloading…" : "↺ Reload Extension"}
              </button>
            )}
          </div>

          {buildLines.length > 0 && (
            <div
              ref={outputRef}
              className="mt-2 h-36 overflow-y-auto rounded border border-border bg-bg-subtle p-2"
            >
              {buildLines.map((line, i) => (
                <div key={i} className={cn(
                  "font-mono text-[10px] leading-[1.6]",
                  line.startsWith("✓")                   ? "text-emerald-400" :
                  line.startsWith("→")                   ? "text-accent"      :
                  line.toLowerCase().includes("error")   ? "text-rose-400"    :
                  "text-tx-muted"
                )}>
                  {line || " "}
                </div>
              ))}
              {buildStatus === "running" && (
                <div className="font-mono text-[10px] text-tx-faint animate-pulse">▌</div>
              )}
              {buildStatus === "failed" && (
                <div className="mt-1 font-mono text-[10px] text-rose-400">Build failed.</div>
              )}
            </div>
          )}
        </section>

      </div>
    </div>
  );
}
