import { JsonTree } from "./JsonTree";

interface Props {
  body: string;
  contentType: string;
}

function parseFormEncoded(body: string): [string, string][] {
  return body.split("&").map((pair) => {
    const [k, ...rest] = pair.split("=");
    return [decodeURIComponent(k ?? ""), decodeURIComponent(rest.join("=") ?? "")];
  });
}

export function BodyViewer({ body, contentType }: Props) {
  if (!body) return <p className="italic text-[11px] text-tx-faint">Empty body</p>;

  const ct = contentType.toLowerCase();

  if (ct.includes("application/json") || ct.includes("+json")) {
    return <JsonTree json={body} />;
  }

  if (ct.includes("application/x-www-form-urlencoded")) {
    return (
      <table className="w-full text-[11px]">
        <tbody>
          {parseFormEncoded(body).map(([k, v], i) => (
            <tr key={i} className="border-b border-border-subtle last:border-0">
              <td className="py-1 pr-3 font-medium text-tx-muted align-top w-1/3 break-all">{k}</td>
              <td className="py-1 font-mono text-tx break-all">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <pre className="whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-tx">
      {body}
    </pre>
  );
}
