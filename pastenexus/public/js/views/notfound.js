import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { setActionBar } from "../components/actionbar.js";

export async function notFoundView(outlet) {
  setActionBar(null);
  outlet.append(h("div", { class: "page" }, h("section", { class: "card empty-state" },
    icon("search", 28), h("h1", null, "Page not found"), h("p", { class: "muted" }, "That page does not exist."),
    h("a", { class: "primary", href: "/" }, icon("back", 15), "Back home"))));
}
