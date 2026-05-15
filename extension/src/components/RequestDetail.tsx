import { useState } from "react";
import { Copy, Check, RotateCcw, Edit2, X, Download } from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { StatusBadge } from "./StatusBadge";
import { BodyViewer } from "./BodyViewer";
import { cn, buildCurlCommand, formatRelativeTime } from "@/shared/utils";
import type { WebhookRequest } from "@/shared/types";
import { RELAY_BASE_URL } from "@/shared/constants";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;

function useCopy(getText: () => string) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(getText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return { copied, copy };
}

function statusColor(code: number) {
  if (code === 0) return "text-rose-400";
  if (code < 300) return "text-emerald-400";
  if (code < 400) return "text-amber-400";
  return "text-rose-400";
}

function ActionBtn({
  onClick, success, icon: Icon, label, successLabel = "Copied!", variant = "default", disabled,
}: {
  onClick: () => void;
  success?: boolean;
  icon: React.FC<{ className?: string }>;
  label: string;
  successLabel?: string;
  variant?: "default" | "accent" | "ghost";
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium",
        "border transition-colors disabled:opacity-40",
        variant === "accent"
          ? "border-accent/40 bg-accent-subtle text-accent hover:bg-accent hover:text-accent-fg"
          : variant === "ghost"
          ? "border-transparent bg-transparent text-tx-muted hover:bg-bg-muted hover:text-tx"
          : "border-border bg-bg-subtle text-tx-muted hover:border-accent/40 hover:bg-accent-subtle hover:text-accent"
      )}
    >
      {success ? <Check className="h-3 w-3 text-emerald-400" /> : <Icon className="h-3 w-3" />}
      {success ? successLabel : label}
    </button>
  );
}

const STRIPPED_HEADERS = new Set([
  "host", "content-length", "transfer-encoding", "connection",
  "keep-alive", "te", "trailer", "upgrade", "via",
  "x-forwarded-for", "x-forwarded-proto", "x-real-ip",
]);

function isStripped(key: string): boolean {
  const k = key.toLowerCase();
  return STRIPPED_HEADERS.has(k) || k.startsWith("cf-") || k.startsWith("sec-");
}

function headersToText(headers: Record<string, string>): string {
  return Object.entries(headers)
    .filter(([k]) => !isStripped(k))
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

function textToHeaders(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    out[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return out;
}

export function RequestDetail({ request }: { request: WebhookRequest }) {
  const curlCopy    = useCopy(() => buildCurlCommand(RELAY_BASE_URL, request));
  const bodyCopy    = useCopy(() => request.body);
  const headersCopy = useCopy(() =>
    Object.entries(request.headers).map(([k, v]) => `${k}: ${v}`).join("\n")
  );

  const [replaying,    setReplaying]    = useState(false);
  const [replayStatus, setReplayStatus] = useState<number | null>(null);
  const [showEdit,     setShowEdit]     = useState(false);
  const [editMethod,   setEditMethod]   = useState(request.method);
  const [editBody,     setEditBody]     = useState(request.body);
  const [editHeaders,  setEditHeaders]  = useState(() => headersToText(request.headers));

  async function replay(body?: string, headersText?: string) {
    setReplaying(true);
    setReplayStatus(null);
    try {
      const headers = headersText !== undefined
        ? textToHeaders(headersText)
        : Object.fromEntries(
            Object.entries(request.headers).filter(([k]) => !isStripped(k))
          );
      const res = await fetch(`${RELAY_BASE_URL}/hook/${request.channelId}`, {
        method: body !== undefined ? editMethod : request.method,
        headers,
        body: (body ?? request.body) || undefined,
      });
      setReplayStatus(res.status);
      setTimeout(() => setReplayStatus(null), 4000);
    } catch {
      setReplayStatus(0);
      setTimeout(() => setReplayStatus(null), 4000);
    }
    setReplaying(false);
  }

  function exportRequest() {
    const blob = new Blob([JSON.stringify(request, null, 2)], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `webhook-${request.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const rawDump =
    `${request.method} ${request.path} HTTP/1.1\n` +
    Object.entries(request.headers).map(([k, v]) => `${k}: ${v}`).join("\n") +
    `\n\n${request.body}`;

  const headerCount = Object.keys(request.headers).length;
  const queryCount  = Object.keys(request.query).length;

  return (
    <div className="flex h-full flex-col bg-bg">
      {/* Summary */}
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
        <StatusBadge method={request.method} />
        <span className="flex-1 truncate font-mono text-[11px] text-tx">{request.path}</span>
        <span className="shrink-0 tabular-nums text-[10px] text-tx-faint">
          {formatRelativeTime(request.receivedAt)}
        </span>
      </div>

      {/* Meta + actions */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border px-3 py-1.5">
        <span className="rounded bg-bg-muted px-1.5 py-0.5 text-[10px] font-medium text-tx-muted">
          {request.size < 1024 ? `${request.size} B` : `${(request.size / 1024).toFixed(1)} KB`}
        </span>
        {request.contentType && (
          <span className="truncate text-[10px] text-tx-faint max-w-[160px]">
            {request.contentType.split(";")[0]}
          </span>
        )}
        <div className="ml-auto flex flex-wrap gap-1">
          <ActionBtn onClick={bodyCopy.copy}    success={bodyCopy.copied}    icon={Copy}     label="Body" />
          <ActionBtn onClick={headersCopy.copy} success={headersCopy.copied} icon={Copy}     label="Headers" />
          <ActionBtn onClick={curlCopy.copy}    success={curlCopy.copied}    icon={Copy}     label="cURL" />
          <ActionBtn onClick={exportRequest}    icon={Download}              label="Export" />
          <ActionBtn
            onClick={() => void replay()}
            disabled={replaying}
            icon={replaying
              ? (({ className }) => <span className={cn("inline-block animate-spin", className)}>↻</span>)
              : RotateCcw}
            label={replayStatus !== null
              ? replayStatus === 0 ? "Error" : String(replayStatus)
              : "Replay"}
            successLabel={replayStatus !== null ? String(replayStatus) : "Sent!"}
            success={replayStatus !== null && replayStatus > 0 && replayStatus < 300}
            variant="accent"
          />
          <ActionBtn
            onClick={() => {
              setEditMethod(request.method);
              setEditBody(request.body);
              setEditHeaders(headersToText(request.headers));
              setShowEdit((v) => !v);
            }}
            icon={showEdit ? X : Edit2}
            label={showEdit ? "Close" : "Edit"}
            variant={showEdit ? "ghost" : "default"}
          />
        </div>
      </div>

      {/* Edit & Replay panel */}
      {showEdit && (
        <div className="shrink-0 border-b border-border bg-bg-subtle px-3 py-2 space-y-2">
          <div className="flex items-center gap-2">
            <select
              value={editMethod}
              onChange={(e) => setEditMethod(e.target.value)}
              className="rounded border border-border bg-bg px-2 py-1 text-[11px] text-tx focus:outline-none"
            >
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
            <span className="flex-1 truncate font-mono text-[10px] text-tx-faint">
              {RELAY_BASE_URL}/hook/{request.channelId}
            </span>
            <button
              onClick={() => void replay(editBody, editHeaders)}
              disabled={replaying}
              className={cn(
                "rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-40",
                "border-accent/40 bg-accent-subtle text-accent hover:bg-accent hover:text-accent-fg"
              )}
            >
              {replaying ? "Sending…" : replayStatus !== null
                ? <span className={statusColor(replayStatus)}>{replayStatus === 0 ? "Error" : replayStatus}</span>
                : "Send"}
            </button>
          </div>
          <div>
            <p className="mb-0.5 text-[10px] font-medium text-tx-faint">Headers</p>
            <textarea
              value={editHeaders}
              onChange={(e) => setEditHeaders(e.target.value)}
              rows={3}
              spellCheck={false}
              className="w-full resize-y rounded border border-border bg-bg px-2 py-1 font-mono text-[11px] text-tx focus:outline-none focus:border-accent/60"
            />
          </div>
          <div>
            <p className="mb-0.5 text-[10px] font-medium text-tx-faint">Body</p>
            <textarea
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
              rows={4}
              spellCheck={false}
              className="w-full resize-y rounded border border-border bg-bg px-2 py-1 font-mono text-[11px] text-tx focus:outline-none focus:border-accent/60"
            />
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs.Root defaultValue="body" className="flex min-h-0 flex-1 flex-col">
        <Tabs.List className="flex shrink-0 border-b border-border px-3">
          {[
            { value: "body",    label: "Body" },
            { value: "headers", label: `Headers${headerCount > 0 ? ` (${headerCount})` : ""}` },
            { value: "query",   label: `Query${queryCount > 0 ? ` (${queryCount})` : ""}` },
            { value: "raw",     label: "Raw" },
          ].map(({ value, label }) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className={cn(
                "border-b-2 border-transparent px-3 py-2 text-[11px] font-medium text-tx-muted",
                "transition-colors hover:text-tx",
                "data-[state=active]:border-accent data-[state=active]:text-accent"
              )}
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <Tabs.Content value="body" className="p-3">
            <BodyViewer body={request.body} contentType={request.contentType} />
          </Tabs.Content>

          <Tabs.Content value="headers" className="p-3">
            {headerCount === 0 ? (
              <p className="italic text-[11px] text-tx-faint">No headers</p>
            ) : (
              <table className="w-full text-[11px]">
                <tbody>
                  {Object.entries(request.headers).map(([k, v]) => (
                    <tr key={k} className="border-b border-border-subtle last:border-0">
                      <td className="py-1 pr-3 font-medium text-tx-muted align-top w-[38%] break-all">{k}</td>
                      <td className="py-1 font-mono text-tx break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Tabs.Content>

          <Tabs.Content value="query" className="p-3">
            {queryCount === 0 ? (
              <p className="italic text-[11px] text-tx-faint">No query parameters</p>
            ) : (
              <table className="w-full text-[11px]">
                <tbody>
                  {Object.entries(request.query).map(([k, v]) => (
                    <tr key={k} className="border-b border-border-subtle last:border-0">
                      <td className="py-1 pr-3 font-medium text-tx-muted align-top w-[38%] break-all">{k}</td>
                      <td className="py-1 font-mono text-tx break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Tabs.Content>

          <Tabs.Content value="raw" className="p-3">
            <pre className="whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-tx">
              {rawDump}
            </pre>
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </div>
  );
}
