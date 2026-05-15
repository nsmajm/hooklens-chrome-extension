// Auto-fills webhook URL into any input that looks like a webhook URL field.
// Matches Element UI, generic inputs, and any input with "webhook" in placeholder/name/id.

const STORAGE_KEY_CHANNEL = "channel_id";
const STORAGE_KEY_RELAY   = "relay_base_url";
const DEFAULT_RELAY       = "https://webhook-inspector-relay.workers.dev";

let webhookUrl = "";

async function getWebhookUrl(): Promise<string> {
  if (webhookUrl) return webhookUrl;
  const [local, synced] = await Promise.all([
    chrome.storage.local.get(STORAGE_KEY_CHANNEL),
    chrome.storage.sync.get(STORAGE_KEY_RELAY),
  ]);
  const channelId = local[STORAGE_KEY_CHANNEL] as string | undefined;
  const relayBase = (synced[STORAGE_KEY_RELAY] as string | undefined)
    ?? (import.meta.env.VITE_RELAY_URL as string | undefined)
    ?? DEFAULT_RELAY;

  if (channelId) webhookUrl = `${relayBase}/hook/${channelId}`;
  return webhookUrl;
}

function isWebhookInput(el: HTMLInputElement): boolean {
  const attrs = [el.placeholder, el.name, el.id, el.getAttribute("aria-label") ?? ""]
    .join(" ")
    .toLowerCase();
  return attrs.includes("webhook");
}

function fillInput(input: HTMLInputElement, url: string) {
  if (input.value) return;
  input.value = url;
  input.dispatchEvent(new Event("input",  { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  // React synthetic event
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(input, url);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  input.style.transition = "box-shadow 0.3s";
  input.style.boxShadow  = "0 0 0 2px rgba(99,102,241,0.5)";
  setTimeout(() => { input.style.boxShadow = ""; }, 1500);
}

async function tryFill(input: HTMLInputElement) {
  if (!isWebhookInput(input)) return;
  const url = await getWebhookUrl();
  if (url) fillInput(input, url);
}

function scanExisting() {
  document.querySelectorAll<HTMLInputElement>("input").forEach((el) => {
    void tryFill(el);
  });
}

const observer = new MutationObserver((mutations) => {
  for (const mut of mutations) {
    for (const node of mut.addedNodes) {
      if (!(node instanceof Element)) continue;
      if (node instanceof HTMLInputElement) {
        void tryFill(node);
      }
      node.querySelectorAll<HTMLInputElement>("input").forEach((el) => {
        void tryFill(el);
      });
    }
  }
});

observer.observe(document.documentElement, { childList: true, subtree: true });

chrome.storage.onChanged.addListener((changes) => {
  if (changes[STORAGE_KEY_CHANNEL] || changes[STORAGE_KEY_RELAY]) {
    webhookUrl = "";
    scanExisting();
  }
});

void scanExisting();
