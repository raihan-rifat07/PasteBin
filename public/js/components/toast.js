// Self-contained toast — no external gooey-toast dependency

let toaster = null;

function getToaster() {
  if (toaster) return toaster;
  toaster = document.createElement("div");
  toaster.className = "gt-toaster";
  document.body.appendChild(toaster);
  return toaster;
}

function showToast(message, kind = "success", duration = 3000) {
  const t = getToaster();
  const el = document.createElement("div");
  el.className = "gt-toast" + (kind === "error" ? " gt-error" : kind === "warning" ? " gt-warning" : kind === "info" ? " gt-info" : "");

  const title = { success: "✓", error: "✕", warning: "⚠", info: "ℹ" }[kind] || "●";
  el.innerHTML = `<strong>${title}</strong><span>${String(message)}</span>`;

  const bar = document.createElement("div");
  bar.className = "gt-bar";
  bar.style.animationDuration = duration + "ms";
  el.appendChild(bar);
  t.appendChild(el);

  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(-8px)";
    el.style.transition = "opacity .2s,transform .2s";
    setTimeout(() => el.remove(), 220);
  }, duration);
}

export function initToasts() {
  // no-op — toaster is lazy-created on first use
}

export function toast(message, kind = "success") {
  const duration = kind === "error" ? 4200 : 2800;
  showToast(message, kind, duration);
}
