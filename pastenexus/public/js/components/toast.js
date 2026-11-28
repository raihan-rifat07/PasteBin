import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

let host;

export function toast(message, kind) {
  if (!host) {
    host = h("div", { class: "toasts", role: "status", "aria-live": "polite" });
    document.body.append(host);
  }
  const el = h("div", { class: `toast${kind === "error" ? " error" : ""}` }, icon(kind === "error" ? "alert" : "check", 14), message);
  host.append(el);
  setTimeout(() => el.remove(), kind === "error" ? 4200 : 2200);
}
