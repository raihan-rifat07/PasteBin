// Toasts via the vendored sileo library (window.sileo, loaded from
// /vendor/sileo-toast.js). Falls back to a minimal inline toast if sileo
// failed to load, so feedback is never silently lost.

declare global {
  interface Window {
    sileo?: {
      init: (opts: { theme: string }) => void;
      success: (opts: { title: string; id: string }) => void;
      error: (opts: { title: string; id: string }) => void;
      warning: (opts: { title: string; id: string }) => void;
      info: (opts: { title: string; id: string }) => void;
    };
    GooeySearchTabs?: {
      mount: (
        el: HTMLElement,
        opts: Record<string, unknown>,
      ) => { destroy: () => void; setTheme: (theme: string) => void };
    };
  }
}

let counter = 0;

function fallbackToast(message: string, kind: string): void {
  let toaster = document.querySelector(".fb-toaster") as HTMLElement | null;
  if (!toaster) {
    toaster = document.createElement("div");
    toaster.className = "fb-toaster";
    toaster.style.cssText =
      "position:fixed;top:1rem;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:.5rem;align-items:center;pointer-events:none";
    document.body.appendChild(toaster);
  }
  const el = document.createElement("div");
  el.textContent = message;
  el.style.cssText =
    "pointer-events:auto;padding:.75rem 1.25rem;border-radius:18px;background:#171717;color:#fff;font-size:.875rem;box-shadow:0 4px 24px rgba(0,0,0,.35);min-width:220px;max-width:360px";
  if (kind === "error") el.style.background = "#7f1d1d";
  else if (kind === "warning") el.style.background = "#78350f";
  else if (kind === "info") el.style.background = "#1e3a5f";
  toaster.appendChild(el);
  setTimeout(() => el.remove(), kind === "error" ? 4200 : 2800);
}

export type ToastKind = "success" | "error" | "warning" | "info";

export function toast(message: string, kind: ToastKind = "success"): void {
  const text = String(message);
  if (typeof window === "undefined" || !window.sileo) {
    fallbackToast(text, kind);
    return;
  }
  // Sileo defaults every toast's id to 'sileo-default' (second call would
  // update the first instead of stacking), so pass a unique id per toast.
  const id = `pastebin-toast-${Date.now()}-${counter++}`;
  window.sileo[kind]({ title: text, id });
}
