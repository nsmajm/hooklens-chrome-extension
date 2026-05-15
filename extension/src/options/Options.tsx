import { useEffect, useRef, useState } from "react";
import { MAX_REQUESTS, RELAY_BASE_URL } from "@/shared/constants";

const STORAGE_KEY_RELAY = "relay_base_url";
const STORAGE_KEY_MAX_REQUESTS = "max_requests";
const UPDATE_SERVER = "http://localhost:7777";

type ServerStatus = "unknown" | "online" | "offline";
type BuildStatus  = "idle" | "running" | "success" | "failed";

export function Options() {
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

  // Auto-scroll output to bottom
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [buildLines]);

  async function checkServer() {
    try {
      const res = await fetch(`${UPDATE_SERVER}/health`, { signal: AbortSignal.timeout(2000) });
      setServerStatus(res.ok ? "online" : "offline");
    } catch {
      setServerStatus("offline");
    }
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
            if (msg.output !== undefined) {
              setBuildLines((prev) => [...prev, msg.output!]);
            }
            if (msg.error) {
              setBuildLines((prev) => [...prev, `Error: ${msg.error}`]);
            }
            if (msg.done) {
              exitCode = msg.exitCode ?? 1;
            }
          }
        }
      }
    } catch (e) {
      setBuildLines((prev) => [...prev, `Could not reach update server: ${String(e)}`]);
      setBuildStatus("failed");
      return;
    }

    setBuildStatus(exitCode === 0 ? "success" : "failed");
  }

  function reloadExtension() {
    setReloading(true);
    setTimeout(() => chrome.runtime.reload(), 500);
  }

  async function save() {
    await Promise.all([
      chrome.storage.sync.set({ [STORAGE_KEY_RELAY]: relayUrl }),
      chrome.storage.local.set({
        auto_open: autoOpen,
        [STORAGE_KEY_MAX_REQUESTS]: maxRequests,
      }),
    ]);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <h1 className="mb-6 text-xl font-semibold text-gray-800">HookLens — Options</h1>

      {/* Relay URL */}
      <div className="mb-4">
        <label className="mb-1.5 block text-sm font-medium text-gray-700">Relay base URL</label>
        <input
          type="url"
          value={relayUrl}
          onChange={(e) => setRelayUrl(e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none"
          placeholder="https://webhook-inspector-relay.workers.dev"
        />
        <p className="mt-1 text-xs text-gray-500">The URL of your deployed Cloudflare Worker relay.</p>
      </div>

      {/* Max requests */}
      <div className="mb-4">
        <label className="mb-1.5 block text-sm font-medium text-gray-700">Max requests to keep</label>
        <input
          type="number"
          min={10}
          max={500}
          value={maxRequests}
          onChange={(e) => setMaxRequests(Math.max(10, Math.min(500, Number(e.target.value))))}
          className="w-28 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <p className="mt-1 text-xs text-gray-500">Older requests are dropped once this limit is reached (10–500).</p>
      </div>

      {/* Auto open */}
      <div className="mb-6">
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={autoOpen}
            onChange={(e) => setAutoOpen(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-sm font-medium text-gray-700">Auto-open inspector when Chrome starts</span>
        </label>
      </div>

      <div className="mb-8 flex items-center gap-3">
        <button
          onClick={save}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          {saved ? "Saved!" : "Save"}
        </button>
      </div>

      <hr className="mb-6 border-gray-200" />

      {/* Update section */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-800">Update Extension</h2>
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                serverStatus === "online" ? "bg-green-500" : serverStatus === "offline" ? "bg-red-400" : "bg-gray-300"
              }`}
            />
            <span className="text-xs text-gray-500">
              {serverStatus === "online"  && "Update server running"}
              {serverStatus === "offline" && "Update server offline"}
              {serverStatus === "unknown" && "Checking server…"}
            </span>
            <button onClick={checkServer} className="ml-1 text-xs text-blue-500 hover:underline">
              Refresh
            </button>
          </div>
        </div>

        {serverStatus === "offline" && (
          <div className="mb-3 rounded-md bg-amber-50 border border-amber-200 px-3 py-2.5">
            <p className="text-xs font-medium text-amber-800 mb-1">Start the update server first:</p>
            <code className="block text-xs text-amber-700 font-mono">
              node native-host/update-server.js
            </code>
            <p className="mt-1 text-xs text-amber-600">
              Or run <code className="font-mono">native-host/start.sh</code> to keep it running in the background.
            </p>
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={runUpdate}
            disabled={buildStatus === "running" || serverStatus !== "online"}
            className="rounded-md bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50 transition-colors"
          >
            {buildStatus === "running" ? "Building…" : "Pull & Build"}
          </button>

          {buildStatus === "success" && (
            <button
              onClick={reloadExtension}
              disabled={reloading}
              className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60 transition-colors"
            >
              {reloading ? "Reloading…" : "↺ Reload Extension"}
            </button>
          )}
        </div>

        {buildLines.length > 0 && (
          <div
            ref={outputRef}
            className="mt-3 h-48 overflow-y-auto rounded-md border border-gray-200 bg-gray-950 p-3"
          >
            {buildLines.map((line, i) => (
              <div key={i} className={`font-mono text-xs leading-5 ${
                line.startsWith("✓") ? "text-green-400" :
                line.startsWith("→") ? "text-blue-300" :
                line.toLowerCase().includes("error") ? "text-red-400" :
                "text-gray-300"
              }`}>
                {line || " "}
              </div>
            ))}
            {buildStatus === "running" && (
              <div className="font-mono text-xs text-gray-500 animate-pulse">▌</div>
            )}
            {buildStatus === "failed" && (
              <div className="mt-1 font-mono text-xs text-red-400">Build failed — check output above.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
