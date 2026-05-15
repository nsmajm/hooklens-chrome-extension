import { Channel } from "./channel";

export { Channel };

interface Env {
  CHANNEL: DurableObjectNamespace;
}

function cors(response: Response): Response {
  const h = new Headers(response.headers);
  h.set("Access-Control-Allow-Origin", "*");
  h.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS");
  h.set("Access-Control-Allow-Headers", "*");
  return new Response(response.body, { status: response.status, headers: h });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);

    if (request.method === "OPTIONS") {
      return cors(new Response(null, { status: 204 }));
    }

    // GET /channel — create a new channel, return its ID
    if (request.method === "GET" && parts[0] === "channel" && parts.length === 1) {
      const channelId = crypto.randomUUID();
      return cors(Response.json({ channelId }));
    }

    // POST|* /hook/:channelId — forward incoming webhook to the Durable Object
    if (parts[0] === "hook" && parts[1]) {
      const channelId = parts[1];
      if (!isUuid(channelId)) {
        return cors(new Response("Invalid channel ID", { status: 400 }));
      }
      const id = env.CHANNEL.idFromName(channelId);
      const stub = env.CHANNEL.get(id);
      return stub.fetch(request);
    }

    // GET /ws/:channelId — WebSocket upgrade forwarded to the Durable Object
    if (parts[0] === "ws" && parts[1]) {
      const channelId = parts[1];
      if (!isUuid(channelId)) {
        return cors(new Response("Invalid channel ID", { status: 400 }));
      }
      const id = env.CHANNEL.idFromName(channelId);
      const stub = env.CHANNEL.get(id);
      return stub.fetch(request);
    }

    return cors(new Response("Not found", { status: 404 }));
  },
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(s: string): boolean {
  return UUID_RE.test(s);
}
