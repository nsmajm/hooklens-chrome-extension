import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (diff < 60_000) return rtf.format(-Math.floor(diff / 1000), "second");
  if (diff < 3_600_000) return rtf.format(-Math.floor(diff / 60_000), "minute");
  return rtf.format(-Math.floor(diff / 3_600_000), "hour");
}

export function buildCurlCommand(
  relayBase: string,
  req: import("./types").WebhookRequest
): string {
  const url = `${relayBase}/hook/${req.channelId}`;
  const headerParts = Object.entries(req.headers)
    .filter(([k]) => !["host", "content-length", "transfer-encoding"].includes(k.toLowerCase()))
    .map(([k, v]) => `-H '${k}: ${v}'`)
    .join(" \\\n  ");
  const body = req.body ? `-d '${req.body.replace(/'/g, "'\\''")}'` : "";
  return `curl -X ${req.method} '${url}' \\\n  ${headerParts}${body ? ` \\\n  ${body}` : ""}`;
}
