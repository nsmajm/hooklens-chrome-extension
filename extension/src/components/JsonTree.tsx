import { useState } from "react";
import { cn } from "@/shared/utils";

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

function Primitive({ value }: { value: string | number | boolean | null }) {
  if (value === null)            return <span className="json-null">null</span>;
  if (typeof value === "boolean") return <span className="json-bool">{String(value)}</span>;
  if (typeof value === "number")  return <span className="json-number">{value}</span>;
  return <span className="json-string">"{value}"</span>;
}

function Node({
  label,
  value,
  depth,
  comma,
}: {
  label?: string;
  value: JsonValue;
  depth: number;
  comma?: boolean;
}) {
  const isObj   = typeof value === "object" && value !== null && !Array.isArray(value);
  const isArr   = Array.isArray(value);
  const isComplex = isObj || isArr;

  const [open, setOpen] = useState(depth < 3);

  const entries = isObj
    ? Object.entries(value as Record<string, JsonValue>)
    : isArr
    ? (value as JsonValue[]).map((v, i) => [String(i), v] as [string, JsonValue])
    : [];

  const bracket = isArr ? ["[", "]"] : ["{", "}"];
  const count   = entries.length;
  const preview = count === 0
    ? `${bracket[0]}${bracket[1]}`
    : open
    ? bracket[0]
    : `${bracket[0]} … ${count} ${count === 1 ? (isArr ? "item" : "key") : (isArr ? "items" : "keys")} ${bracket[1]}`;

  return (
    <div className="leading-5">
      <span className="select-none">
        {label !== undefined && (
          <span className="json-key cursor-default">"{label}"</span>
        )}
        {label !== undefined && <span className="json-punct">: </span>}
        {isComplex ? (
          <button
            onClick={() => setOpen((o) => !o)}
            className={cn(
              "font-mono text-[11px] rounded px-0.5 -mx-0.5",
              "text-tx-muted hover:bg-bg-muted transition-colors"
            )}
          >
            {open && count > 0 ? (
              <span className="json-punct">{bracket[0]}</span>
            ) : (
              <span className="text-tx-faint">{preview}</span>
            )}
          </button>
        ) : (
          <Primitive value={value as string | number | boolean | null} />
        )}
        {comma && <span className="json-punct">,</span>}
      </span>

      {isComplex && open && count > 0 && (
        <>
          <div className="ml-4 border-l border-border-subtle pl-2">
            {entries.map(([k, v], i) => (
              <Node
                key={k}
                label={isArr ? undefined : k}
                value={v}
                depth={depth + 1}
                comma={i < entries.length - 1}
              />
            ))}
          </div>
          <span className="json-punct">{bracket[1]}</span>
          {comma && <span className="json-punct">,</span>}
        </>
      )}
    </div>
  );
}

export function JsonTree({ json }: { json: string }) {
  let parsed: JsonValue;
  try {
    parsed = JSON.parse(json) as JsonValue;
  } catch {
    return (
      <pre className="whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-tx">
        {json}
      </pre>
    );
  }

  return (
    <div className="font-mono text-[11px] leading-5 text-tx">
      <Node value={parsed} depth={0} />
    </div>
  );
}
