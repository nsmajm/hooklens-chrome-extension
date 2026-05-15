import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { LiveDot } from "./LiveDot";

interface UrlBarProps {
  url: string;
  connected: boolean;
}

export function UrlBar({ url, connected }: UrlBarProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-bg-subtle px-3 py-2">
      <LiveDot connected={connected} />
      <span className="flex-1 truncate font-mono text-[11px] text-tx-muted select-all">
        {url || "Initialising…"}
      </span>
      <button
        onClick={copy}
        disabled={!url}
        title="Copy URL"
        className="shrink-0 rounded-md p-1 text-tx-faint transition-colors hover:bg-bg-muted hover:text-tx disabled:opacity-30"
      >
        {copied
          ? <Check className="h-3.5 w-3.5 text-emerald-400" />
          : <Copy className="h-3.5 w-3.5" />
        }
      </button>
    </div>
  );
}
