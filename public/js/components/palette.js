import { h, clear } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { navigate } from "../router.js";
import { cycleTheme } from "../lib/theme.js";

let overlay = null;

function commands() {
  return [
    { label: "New paste", icon: "plus", run: () => navigate("/") },
    { label: "Explore public pastes", icon: "compass", run: () => navigate("/explore") },
    { label: "My pastes", icon: "user", run: () => navigate("/account") },
    { label: "Settings", icon: "sliders", run: () => navigate("/account#settings") },
    { label: "Pastebin.com bridge", icon: "layers", run: () => navigate("/bridge") },
    { label: "API & CLI docs", icon: "book", run: () => navigate("/docs") },
    { label: "Switch theme", icon: "sun", run: cycleTheme },
  ];
}

export function closePalette() {
  if (overlay) overlay.remove();
  overlay = null;
}

export function openPalette() {
  if (overlay) return closePalette();
  let hover = 0;
  let shown = commands();

  const list = h("div", { class: "palette-list" });
  const input = h("input", {
    type: "text",
    placeholder: "Type a command or paste an ID…",
    autocomplete: "off",
    spellcheck: "false",
    "aria-label": "Command palette",
  });

  function runItem(item) {
    closePalette();
    item.run();
  }

  function paint() {
    clear(list);
    shown.forEach((item, index) => {
      list.append(h("button", {
        type: "button",
        class: `palette-item${index === hover ? " hover" : ""}`,
        onclick: () => runItem(item),
      }, icon(item.icon, 16), item.label));
    });
  }

  function filter() {
    const q = input.value.trim();
    const base = commands().filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
    if (/^[A-Za-z0-9_-]{3,40}$/.test(q) && !base.length) base.push({ label: `Open paste ${q}`, icon: "file", run: () => navigate(`/p/${q}`) });
    shown = base;
    hover = 0;
    paint();
  }

  input.addEventListener("input", filter);
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      hover = Math.min(shown.length - 1, hover + 1);
      paint();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      hover = Math.max(0, hover - 1);
      paint();
    } else if (event.key === "Enter" && shown[hover]) {
      event.preventDefault();
      runItem(shown[hover]);
    } else if (event.key === "Escape") {
      closePalette();
    }
  });

  overlay = h("div", { class: "overlay", onclick: (event) => event.target === overlay && closePalette() },
    h("div", { class: "palette", role: "dialog", "aria-label": "Command palette" }, input, list));
  document.body.append(overlay);
  paint();
  input.focus();
}
