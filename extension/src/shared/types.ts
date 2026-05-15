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

export type SwMessage =
  | { type: "NEW_REQUEST"; request: WebhookRequest }
  | { type: "CONNECTION_STATUS"; connected: boolean };

export type PopupToSw =
  | { type: "CLEAR_HISTORY" }
  | { type: "GET_STATUS" };
