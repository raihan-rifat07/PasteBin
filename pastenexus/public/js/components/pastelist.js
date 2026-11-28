import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { formatBytes, timeAgo } from "../lib/format.js";
import { navigate } from "../router.js";

export function pasteList(items) {
  return h("ul", { class: "paste-list" }, items.map((p) => h("li", null,
    h("a", {
      class: "paste-link",
      href: `/p/${p.id}`,
      onclick: (event) => {
        event.preventDefault();
        navigate(`/p/${p.id}`);
      },
    }, h("span", { class: "paste-title" }, p.title || p.id), h("span", { class: "paste-id" }, p.id)),
    h("div", { class: "paste-meta" },
      h("span", { class: "badge" }, p.language),
      p.encrypted ? h("span", { class: "badge subtle" }, icon("lock", 11), "encrypted") : null,
      p.protected ? h("span", { class: "badge subtle" }, icon("key", 11), "password") : null,
      h("span", { class: "meta-item" }, icon("eye", 13), `${p.views}`),
      h("span", null, formatBytes(p.size_bytes)),
      h("span", null, timeAgo(p.created_at))))));
}
