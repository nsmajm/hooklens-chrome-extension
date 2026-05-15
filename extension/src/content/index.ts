(function () {
const _win = window as unknown as Record<string, unknown>;
if (_win.__whInspector) return;
_win.__whInspector = true;

const STORAGE_KEY         = "panel_bounds";
const STORAGE_KEY_VISIBLE = "panel_visible";
const STORAGE_KEY_FAB     = "fab_top";
const PANEL_ID        = "__webhook_inspector__";
const FAB_ID          = "__webhook_inspector_fab__";
const TOGGLE_MSG      = "TOGGLE_PANEL";

interface Bounds {
  left: number; top: number; width: number; height: number; visible: boolean;
}

function panelWidth()  { return Math.min(420, window.innerWidth  - 16); }
function panelHeight() { return Math.min(560, window.innerHeight - 16); }

let bounds: Bounds = {
  left:    window.innerWidth  - panelWidth()  - 8,
  top:     Math.max(8, (window.innerHeight - panelHeight()) / 2),
  width:   panelWidth(),
  height:  panelHeight(),
  visible: false,
};

let container: HTMLDivElement | null      = null;
let cover: HTMLDivElement | null          = null;
let fab: HTMLDivElement | null            = null;
let fabBadge: HTMLSpanElement | null      = null;
let darkModeBtn: HTMLButtonElement | null = null;
let isDark = false;
let fabTop = window.innerHeight / 2 - 28;
let unseenCount = 0;

const DARK_MODE_KEY = "dark_mode";

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  await loadBounds();
  await loadDarkMode();
  buildFab();
  buildPanel();

  chrome.runtime.onMessage.addListener((msg: { type: string }) => {
    if (msg.type === TOGGLE_MSG) toggle();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    // Sync open/closed state across all tabs
    if (changes[STORAGE_KEY_VISIBLE]) {
      const next = changes[STORAGE_KEY_VISIBLE].newValue as boolean | undefined;
      if (next != null && next !== bounds.visible) {
        bounds.visible = next;
        applyVisibility();
      }
    }
    // Badge counter for new requests while panel is hidden
    if (changes["webhook_requests"] && !bounds.visible) {
      const next = (changes["webhook_requests"].newValue as unknown[]) ?? [];
      const prev = (changes["webhook_requests"].oldValue as unknown[]) ?? [];
      const added = next.length - prev.length;
      if (added > 0) { unseenCount += added; updateBadge(); }
    }
  });
}

// ── Storage ───────────────────────────────────────────────────────────────────

async function loadBounds() {
  try {
    const saved = await chrome.storage.local.get([STORAGE_KEY, STORAGE_KEY_VISIBLE, STORAGE_KEY_FAB]);
    if (saved[STORAGE_KEY]) {
      const b = saved[STORAGE_KEY] as Partial<Bounds>;
      bounds.left   = b.left   ?? bounds.left;
      bounds.top    = b.top    ?? bounds.top;
      bounds.width  = b.width  ?? bounds.width;
      bounds.height = b.height ?? bounds.height;
    }
    // visible is stored separately so cross-tab position changes don't reset it
    if (saved[STORAGE_KEY_VISIBLE] != null) {
      bounds.visible = saved[STORAGE_KEY_VISIBLE] as boolean;
    }
    bounds.width  = Math.min(bounds.width,  panelWidth());
    bounds.height = Math.min(bounds.height, panelHeight());
    bounds.left   = clamp(bounds.left, 0, window.innerWidth  - bounds.width);
    bounds.top    = clamp(bounds.top,  0, window.innerHeight - 60);
    if (saved[STORAGE_KEY_FAB] != null) {
      fabTop = clamp(saved[STORAGE_KEY_FAB] as number, 0, window.innerHeight - 56);
    }
  } catch { /* storage unavailable */ }
}

function saveBounds() {
  try {
    const { visible, ...pos } = bounds;
    chrome.storage.local.set({
      [STORAGE_KEY]: pos,
      [STORAGE_KEY_VISIBLE]: visible,
    });
  } catch { /* */ }
}

async function loadDarkMode() {
  try {
    const v = await chrome.storage.sync.get(DARK_MODE_KEY);
    isDark = (v[DARK_MODE_KEY] as boolean | undefined)
      ?? window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch { /* */ }
}

function toggleDarkMode() {
  isDark = !isDark;
  chrome.storage.sync.set({ [DARK_MODE_KEY]: isDark });
  applyDarkModeBtn();
}

function applyDarkModeBtn() {
  if (!darkModeBtn) return;
  darkModeBtn.textContent = isDark ? "☀" : "🌙";
  darkModeBtn.title = isDark ? "Switch to light mode" : "Switch to dark mode";
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

// ── FAB ───────────────────────────────────────────────────────────────────────

function buildFab() {
  if (document.getElementById(FAB_ID)) return;

  fab = document.createElement("div");
  fab.id = FAB_ID;
  applyFabStyle();

  const icon = document.createElement("img");
  icon.src = chrome.runtime.getURL("icons/icon48.png");
  icon.style.cssText = "width:20px;height:20px;border-radius:4px;pointer-events:none";

  fabBadge = document.createElement("span");
  fabBadge.style.cssText = [
    "display:none", "position:absolute", "top:-5px", "right:-5px",
    "min-width:16px", "height:16px", "padding:0 4px", "border-radius:8px",
    "background:#ef4444", "color:#fff", "font-size:9px", "font-weight:700",
    "font-family:system-ui,sans-serif", "line-height:16px", "text-align:center",
    "pointer-events:none",
  ].join(";");

  fab.appendChild(icon);
  fab.appendChild(fabBadge);
  document.documentElement.appendChild(fab);

  let dragged = false;
  let dragStartY = 0, dragStartTop = 0;

  fab.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragStartY   = e.clientY;
    dragStartTop = fabTop;
    dragged      = false;

    const move = (e: MouseEvent) => {
      const dy = e.clientY - dragStartY;
      if (Math.abs(dy) > 4) dragged = true;
      fabTop = clamp(dragStartTop + dy, 0, window.innerHeight - 56);
      if (fab) fab.style.top = `${fabTop}px`;
    };
    const up = () => {
      if (dragged) {
        try { chrome.storage.local.set({ [STORAGE_KEY_FAB]: fabTop }); } catch { /* */ }
      }
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });

  fab.addEventListener("click", () => {
    if (!dragged) toggle();
  });
}

function applyFabStyle() {
  if (!fab) return;
  fab.style.cssText = [
    "position:fixed", "right:0", `top:${fabTop}px`,
    "z-index:2147483646",
    "width:40px", "height:56px",
    "background:#18181f",
    "border-radius:10px 0 0 10px",
    "box-shadow:-2px 0 12px rgba(0,0,0,0.35),0 0 0 1px rgba(255,255,255,0.07)",
    "display:flex", "align-items:center", "justify-content:center",
    "cursor:pointer", "user-select:none",
  ].join(";");
}

function updateBadge() {
  if (!fabBadge) return;
  fabBadge.textContent  = unseenCount > 99 ? "99+" : String(unseenCount);
  fabBadge.style.display = unseenCount > 0 ? "block" : "none";
}

function clearBadge() {
  unseenCount = 0;
  updateBadge();
}

// ── Panel ─────────────────────────────────────────────────────────────────────

function buildPanel() {
  if (document.getElementById(PANEL_ID)) return;

  container = document.createElement("div");
  container.id = PANEL_ID;
  applyContainerStyle();

  // Header — sits above everything via position:relative + z-index
  const header = document.createElement("div");
  header.style.cssText = [
    "position:relative", "z-index:10",
    "height:32px", "background:#18181f",
    "cursor:move", "flex-shrink:0",
    "display:flex", "align-items:center", "justify-content:space-between",
    "padding:0 10px", "user-select:none",
    "border-radius:12px 12px 0 0",
    "border-bottom:1px solid #2a2a3d",
  ].join(";");

  const title = document.createElement("span");
  title.textContent = "⬡ HookLens";
  title.style.cssText = "color:#9090b0;font-size:11px;font-family:system-ui,sans-serif;font-weight:600;letter-spacing:0.02em;pointer-events:none";

  const btnCss = [
    "background:none", "border:none", "cursor:pointer",
    "color:#666688", "font-size:14px", "line-height:1",
    "display:flex", "align-items:center", "justify-content:center",
    "width:24px", "height:24px", "border-radius:4px",
    "transition:background 0.1s,color 0.1s", "flex-shrink:0",
  ].join(";");

  darkModeBtn = document.createElement("button");
  applyDarkModeBtn();
  darkModeBtn.style.cssText = btnCss;
  darkModeBtn.onmouseenter = () => { darkModeBtn!.style.background = "rgba(255,255,255,0.08)"; darkModeBtn!.style.color = "#c0c0e0"; };
  darkModeBtn.onmouseleave = () => { darkModeBtn!.style.background = "none"; darkModeBtn!.style.color = "#666688"; };
  darkModeBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleDarkMode(); });

  const closeBtn = document.createElement("button");
  closeBtn.innerHTML = "&#x2715;";
  closeBtn.title = "Close";
  closeBtn.style.cssText = btnCss;
  closeBtn.onmouseenter = () => { closeBtn.style.color = "#ef4444"; closeBtn.style.background = "rgba(239,68,68,0.1)"; };
  closeBtn.onmouseleave = () => { closeBtn.style.color = "#666688"; closeBtn.style.background = "none"; };
  closeBtn.addEventListener("click", (e) => { e.stopPropagation(); toggle(false); });

  const btnGroup = document.createElement("div");
  btnGroup.style.cssText = "display:flex;align-items:center;gap:2px;flex-shrink:0";
  btnGroup.appendChild(darkModeBtn);
  btnGroup.appendChild(closeBtn);

  header.appendChild(title);
  header.appendChild(btnGroup);

  // iframe
  const iframe = document.createElement("iframe");
  iframe.src = chrome.runtime.getURL("embedded.html");
  iframe.style.cssText = "width:100%;flex:1;border:none;display:block;background:transparent;min-height:0";
  iframe.allow = "clipboard-write";

  // drag cover (only active while dragging)
  cover = document.createElement("div");
  cover.style.cssText = "display:none;position:absolute;inset:0;z-index:9;cursor:move";

  // resize handle
  const resizer = document.createElement("div");
  resizer.style.cssText = "position:absolute;right:0;bottom:0;width:24px;height:24px;cursor:se-resize;z-index:11;display:flex;align-items:flex-end;justify-content:flex-end;padding:4px";
  const rIcon = document.createElement("div");
  rIcon.style.cssText = [
    "width:12px", "height:12px",
    "border-right:2px solid #6666aa",
    "border-bottom:2px solid #6666aa",
    "opacity:0.7",
    "transition:opacity 0.15s",
  ].join(";");
  resizer.addEventListener("mouseenter", () => { rIcon.style.opacity = "1"; });
  resizer.addEventListener("mouseleave", () => { rIcon.style.opacity = "0.7"; });
  resizer.appendChild(rIcon);

  container.appendChild(header);
  container.appendChild(iframe);
  container.appendChild(cover);
  container.appendChild(resizer);
  document.documentElement.appendChild(container);

  makeDraggable(header);
  makeResizable(resizer);
}

function applyContainerStyle() {
  if (!container) return;
  container.style.cssText = [
    "position:fixed",
    `left:${bounds.left}px`, `top:${bounds.top}px`,
    `width:${bounds.width}px`, `height:${bounds.height}px`,
    "z-index:2147483647",
    `display:${bounds.visible ? "flex" : "none"}`,
    "flex-direction:column",
    "border-radius:12px",
    "box-shadow:0 8px 40px rgba(0,0,0,0.4),0 0 0 1px rgba(255,255,255,0.07)",
    "overflow:hidden",
  ].join(";");
}

// ── Toggle ────────────────────────────────────────────────────────────────────

function toggle(force?: boolean) {
  bounds.visible = force !== undefined ? force : !bounds.visible;
  applyVisibility();
  saveBounds();
}

function applyVisibility() {
  if (!container) return;
  container.style.display = bounds.visible ? "flex" : "none";
  if (bounds.visible) clearBadge();
}

// ── Drag ──────────────────────────────────────────────────────────────────────

function makeDraggable(handle: HTMLElement) {
  let ox = 0, oy = 0, ol = 0, ot = 0;

  handle.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || (e.target as HTMLElement).tagName === "BUTTON") return;
    e.preventDefault();
    ox = e.clientX; oy = e.clientY; ol = bounds.left; ot = bounds.top;
    if (cover) cover.style.display = "block";

    const move = (e: MouseEvent) => {
      bounds.left = clamp(ol + e.clientX - ox, 0, window.innerWidth  - bounds.width);
      bounds.top  = clamp(ot + e.clientY - oy, 0, window.innerHeight - 60);
      if (container) { container.style.left = `${bounds.left}px`; container.style.top = `${bounds.top}px`; }
    };
    const up = () => {
      if (cover) cover.style.display = "none";
      saveBounds();
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });
}

// ── Resize ────────────────────────────────────────────────────────────────────

function makeResizable(handle: HTMLElement) {
  let ox = 0, oy = 0, ow = 0, oh = 0;

  handle.addEventListener("mousedown", (e) => {
    e.preventDefault(); e.stopPropagation();
    ox = e.clientX; oy = e.clientY; ow = bounds.width; oh = bounds.height;
    if (cover) { cover.style.display = "block"; cover.style.cursor = "se-resize"; }

    const move = (e: MouseEvent) => {
      bounds.width  = Math.max(300, ow + e.clientX - ox);
      bounds.height = Math.max(280, oh + e.clientY - oy);
      if (container) { container.style.width = `${bounds.width}px`; container.style.height = `${bounds.height}px`; }
    };
    const up = () => {
      if (cover) { cover.style.display = "none"; cover.style.cursor = "move"; }
      saveBounds();
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });
}

init();
})();
