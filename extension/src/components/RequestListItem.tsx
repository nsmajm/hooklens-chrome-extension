import { Star } from "lucide-react";
import { cn, formatRelativeTime } from "@/shared/utils";
import { StatusBadge } from "./StatusBadge";
import type { WebhookRequest } from "@/shared/types";

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-sm bg-amber-300/60 text-inherit not-italic">
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}

interface Props {
  request: WebhookRequest;
  selected: boolean;
  isNew?: boolean;
  bookmarked?: boolean;
  search?: string;
  onClick: () => void;
  onBookmark: (e: React.MouseEvent) => void;
}

export function RequestListItem({ request, selected, isNew, bookmarked, search = "", onClick, onBookmark }: Props) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-2 px-2 py-1.5 text-left transition-colors",
        "border-b border-border-subtle last:border-0",
        selected ? "bg-accent-subtle" : "hover:bg-bg-subtle",
        isNew && "animate-slide-in"
      )}
    >
      <StatusBadge method={request.method} />
      <span className={cn(
        "min-w-0 flex-1 truncate font-mono text-[11px]",
        selected ? "text-accent" : "text-tx-muted group-hover:text-tx"
      )}>
        <Highlight text={request.path} query={search} />
      </span>
      <span className="shrink-0 text-[10px] tabular-nums text-tx-faint">
        {formatRelativeTime(request.receivedAt)}
      </span>
      <span
        role="button"
        onClick={onBookmark}
        className={cn(
          "shrink-0 rounded p-0.5 transition-colors",
          bookmarked
            ? "text-amber-400"
            : "text-transparent group-hover:text-tx-faint hover:!text-amber-400"
        )}
      >
        <Star className="h-3 w-3" fill={bookmarked ? "currentColor" : "none"} />
      </span>
    </button>
  );
}
