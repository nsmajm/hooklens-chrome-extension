export interface WebhookRequest {
  id: string;
  channelId: string;
  receivedAt: string;
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: string;
  contentType: string;
  size: number;
}

export type WsServerMessage =
  | { type: "history"; requests: WebhookRequest[] }
  | { type: "request"; data: WebhookRequest }
  | { type: "pong" }
  | { type: "error"; message: string };

export type WsClientMessage =
  | { type: "ping" };
