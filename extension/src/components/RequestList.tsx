import { RequestListItem } from "./RequestListItem";
import type { WebhookRequest } from "@/shared/types";

interface Props {
  requests: WebhookRequest[];
  selectedId: string | null;
  newestId: string | null;
  onSelect: (id: string) => void;
  search?: string;
  bookmarkedIds?: Set<string>;
  onBookmark?: (id: string) => void;
}

export function RequestList({
  requests,
  selectedId,
  newestId,
  onSelect,
  search = "",
  bookmarkedIds = new Set(),
  onBookmark,
}: Props) {
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-3 py-10 text-center">
        <span className="text-xl">🪝</span>
        <p className="text-[11px] text-tx-muted">No requests yet</p>
        <p className="text-[10px] text-tx-faint">Send a webhook to your URL</p>
      </div>
    );
  }

  return (
    <div>
      {requests.map((req) => (
        <RequestListItem
          key={req.id}
          request={req}
          selected={req.id === selectedId}
          isNew={req.id === newestId}
          search={search}
          bookmarked={bookmarkedIds.has(req.id)}
          onClick={() => onSelect(req.id)}
          onBookmark={(e) => { e.stopPropagation(); onBookmark?.(req.id); }}
        />
      ))}
    </div>
  );
}
