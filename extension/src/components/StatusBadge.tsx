import { cn } from "@/shared/utils";

const METHOD_STYLES: Record<string, string> = {
  GET:     "bg-emerald-500/15 text-emerald-400 ring-emerald-500/20",
  POST:    "bg-indigo-500/15  text-indigo-400  ring-indigo-500/20",
  PUT:     "bg-amber-500/15   text-amber-400   ring-amber-500/20",
  PATCH:   "bg-orange-500/15  text-orange-400  ring-orange-500/20",
  DELETE:  "bg-rose-500/15    text-rose-400    ring-rose-500/20",
  HEAD:    "bg-purple-500/15  text-purple-400  ring-purple-500/20",
  OPTIONS: "bg-slate-500/15   text-slate-400   ring-slate-500/20",
};

export function StatusBadge({ method }: { method: string }) {
  const m = method.toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5",
        "font-mono text-[10px] font-bold tracking-wider",
        "ring-1 ring-inset",
        METHOD_STYLES[m] ?? "bg-slate-500/15 text-slate-400 ring-slate-500/20"
      )}
    >
      {m}
    </span>
  );
}
