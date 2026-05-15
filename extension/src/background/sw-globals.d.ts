// Service Worker global APIs not included in the DOM lib
declare function skipWaiting(): Promise<void>;
declare const clients: Clients;

interface ExtendableEvent extends Event {
  waitUntil(f: Promise<unknown>): void;
}
