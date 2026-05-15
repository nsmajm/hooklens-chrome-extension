import { useMemo } from "react";

interface Token {
  type: "key" | "string" | "number" | "bool" | "null" | "punct" | "ws";
  value: string;
}

function tokenize(json: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < json.length) {
    // whitespace
    const wsMatch = json.slice(i).match(/^(\s+)/);
    if (wsMatch) {
      tokens.push({ type: "ws", value: wsMatch[1] });
      i += wsMatch[1].length;
      continue;
    }

    // string — could be key or value; we'll decide based on what follows
    if (json[i] === '"') {
      let j = i + 1;
      while (j < json.length) {
        if (json[j] === "\\") { j += 2; continue; }
        if (json[j] === '"') { j++; break; }
        j++;
      }
      const raw = json.slice(i, j);
      // peek past whitespace to see if next non-ws char is ':'
      let peek = j;
      while (peek < json.length && /\s/.test(json[peek])) peek++;
      const isKey = json[peek] === ":";
      tokens.push({ type: isKey ? "key" : "string", value: raw });
      i = j;
      continue;
    }

    // number
    const numMatch = json.slice(i).match(/^(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
    if (numMatch) {
      tokens.push({ type: "number", value: numMatch[1] });
      i += numMatch[1].length;
      continue;
    }

    // bool / null
    if (json.slice(i, i + 4) === "true")  { tokens.push({ type: "bool", value: "true"  }); i += 4; continue; }
    if (json.slice(i, i + 5) === "false") { tokens.push({ type: "bool", value: "false" }); i += 5; continue; }
    if (json.slice(i, i + 4) === "null")  { tokens.push({ type: "null", value: "null"  }); i += 4; continue; }

    // punctuation
    tokens.push({ type: "punct", value: json[i] });
    i++;
  }

  return tokens;
}

const CLASS: Record<Token["type"], string> = {
  key:    "json-key",
  string: "json-string",
  number: "json-number",
  bool:   "json-bool",
  null:   "json-null",
  punct:  "json-punct",
  ws:     "",
};

export function JsonHighlight({ json }: { json: string }) {
  const tokens = useMemo(() => {
    try {
      const pretty = JSON.stringify(JSON.parse(json), null, 2);
      return tokenize(pretty);
    } catch {
      return [{ type: "ws" as const, value: json }];
    }
  }, [json]);

  return (
    <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-tx">
      {tokens.map((t, i) =>
        t.type === "ws" ? (
          t.value
        ) : (
          <span key={i} className={CLASS[t.type]}>
            {t.value}
          </span>
        )
      )}
    </pre>
  );
}
