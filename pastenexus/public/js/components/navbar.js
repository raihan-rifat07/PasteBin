import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { cycleTheme, currentTheme, onThemeChange } from "../lib/theme.js";
import { navigate } from "../router.js";
import { openPalette } from "./palette.js";

const LINKS = [
  { path: "/", label: "New", icon: "plus", cta: true },
  { path: "/explore", label: "Explore", icon: "compass" },
  { path: "/account", label: "My pastes", icon: "user" },
  { path: "/bridge", label: "Bridge", icon: "layers" },
  { path: "/docs", label: "Docs", icon: "book" },
];

const THEME_ICON = { light: "sun", dark: "moon", system: "monitor" };

export function mountNavbar(host) {
  const themeButton = h("button", { type: "button", class: "nav-item", title: "Theme", "aria-label": "Switch theme", onclick: cycleTheme });
  const paletteButton = h("button", { type: "button", class: "nav-item", title: "Command palette (Ctrl/Cmd+K)", "aria-label": "Command palette", onclick: openPalette },
    icon("command", 15), h("span", { class: "lbl kbd" }, "K"));

  const items = LINKS.map((link) => h("a", {
    href: link.path,
    class: `nav-item${link.cta ? " cta" : ""}`,
    "data-path": link.path,
    onclick: (event) => {
      event.preventDefault();
      navigate(link.path);
    },
  }, icon(link.icon, 15), h("span", { class: "lbl" }, link.label)));

  const brand = h("a", {
    href: "/",
    class: "brand",
    "aria-label": "PasteNexus home",
    onclick: (event) => {
      event.preventDefault();
      navigate("/");
    },
  }, icon("clipboard", 18), h("span", { class: "brand-name" }, "PasteNexus"));

  function paintTheme() {
    themeButton.replaceChildren(icon(THEME_ICON[currentTheme()] || "monitor", 15));
    themeButton.title = `Theme: ${currentTheme()}`;
  }

  paintTheme();
  onThemeChange(paintTheme);

  host.append(brand, h("span", { class: "sep" }), ...items, h("span", { class: "sep" }), paletteButton, themeButton);

  return {
    setActive(pathname) {
      for (const el of items) {
        const target = el.dataset.path;
        const active = target === "/" ? pathname === "/" : pathname === target || pathname.startsWith(`${target}/`);
        el.classList.toggle("active", active && !el.classList.contains("cta"));
      }
    },
  };
}
