import { h, clear } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

let bar;

function ensure() {
  if (!bar) {
    bar = h("div", { class: "abar", role: "toolbar", "aria-label": "Actions", hidden: true });
    document.body.append(bar);
  }
  return bar;
}

export function setActionBar(actions) {
  const el = ensure();
  clear(el);
  if (!actions || !actions.length) {
    el.hidden = true;
    return {};
  }
  const refs = {};
  for (const action of actions) {
    if (action === "sep") {
      el.append(h("span", { class: "sep" }));
      continue;
    }
    const classes = ["act", action.primary ? "primary-act" : "", action.danger ? "danger-act" : ""].filter(Boolean).join(" ");
    const attrs = { class: classes, title: action.title || action.label, "aria-label": action.label };
    const children = [icon(action.icon, 16), h("span", { class: "lbl" }, action.label)];
    const node = action.href
      ? h("a", { ...attrs, href: action.href, target: action.external ? "_blank" : undefined, rel: action.external ? "noopener noreferrer" : undefined }, ...children)
      : h("button", { ...attrs, type: "button", disabled: action.disabled, onclick: action.onClick }, ...children);
    if (action.id) refs[action.id] = node;
    el.append(node);
  }
  el.hidden = false;
  return refs;
}

export function hideActionBar() {
  if (bar) {
    clear(bar);
    bar.hidden = true;
  }
}

export function setBusy(node, busy, iconName, label) {
  if (!node) return;
  node.disabled = busy;
  const svg = node.querySelector("svg");
  const next = icon(busy ? "loader" : iconName, 16, busy ? "spin" : "");
  if (svg) svg.replaceWith(next);
  if (label) node.querySelector(".lbl").textContent = label;
}
