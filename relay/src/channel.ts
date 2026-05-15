import type { WebhookRequest, WsClientMessage, WsServerMessage } from "./types";

const MAX_HISTORY = 100;
const STORAGE_KEY = "history";
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

function pruneOld(history: WebhookRequest[]): WebhookRequest[] {
  const cutoff = Date.now() - MAX_AGE_MS;
  return history.filter((r) => new Date(r.receivedAt).getTime() >= cutoff);
}

function send(ws: WebSocket, msg: WsServerMessage): void {
  ws.send(JSON.stringify(msg));
}

export class Channel implements DurableObject {
  private state: DurableObjectState;
  private sessions: Set<WebSocket> = new Set();
  private history: WebhookRequest[] = [];
  private loaded = false;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    const stored = await this.state.storage.get<WebhookRequest[]>(STORAGE_KEY);
    this.history = pruneOld(stored ?? []);
    this.loaded = true;
  }

  async fetch(request: Request): Promise<Response> {
    await this.ensureLoaded();

    const upgrade = request.headers.get("Upgrade");

    if (upgrade?.toLowerCase() === "websocket") {
      return this.handleWebSocket(request);
    }

    const method = request.method.toUpperCase();
    if (method === "OPTIONS") {
      return this.corsResponse(new Response(null, { status: 204 }));
    }

    return this.corsResponse(await this.handleIncoming(request));
  }

  private async handleWebSocket(_request: Request): Promise<Response> {
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];

    server.accept();
    this.sessions.add(server);

    send(server, { type: "history", requests: this.history.slice(-50) });

    server.addEventListener("message", (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as WsClientMessage;
        if (msg.type === "ping") send(server, { type: "pong" });
      } catch {
        // ignore malformed messages
      }
    });

    server.addEventListener("close", () => {
      this.sessions.delete(server);
    });

    server.addEventListener("error", () => {
      this.sessions.delete(server);
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  private async handleIncoming(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const query: Record<string, string> = {};
    url.searchParams.forEach((v, k) => {
      query[k] = v;
    });

    const headers: Record<string, string> = {};
    request.headers.forEach((v, k) => {
      headers[k] = v;
    });

    const bodyText = await request.text();
    const contentType = request.headers.get("content-type") ?? "";

    const req: WebhookRequest = {
      id: crypto.randomUUID(),
      channelId: url.pathname.split("/").filter(Boolean)[1] ?? "",
      receivedAt: new Date().toISOString(),
      method: request.method.toUpperCase(),
      path: url.pathname,
      query,
      headers,
      body: bodyText,
      contentType,
      size: new TextEncoder().encode(bodyText).length,
    };

    this.history = pruneOld([...this.history.slice(-(MAX_HISTORY - 1)), req]);
    await this.state.storage.put(STORAGE_KEY, this.history);

    const msg: WsServerMessage = { type: "request", data: req };
    const payload = JSON.stringify(msg);
    for (const ws of this.sessions) {
      try {
        ws.send(payload);
      } catch {
        this.sessions.delete(ws);
      }
    }

    return Response.json({ received: true, id: req.id });
  }

  private corsResponse(response: Response): Response {
    const headers = new Headers(response.headers);
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "*");
    return new Response(response.body, {
      status: response.status,
      headers,
    });
  }
}
