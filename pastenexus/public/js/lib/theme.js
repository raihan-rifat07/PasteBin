import { getSettings, saveSettings } from "./store.js";

const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

export function currentTheme() {
  return getSettings().theme;
}

function apply(preference) {
  const resolved = preference === "system" ? (media.matches ? "dark" : "light") : preference;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  listeners.forEach((fn) => fn(preference));
}

export function setTheme(preference) {
  saveSettings({ theme: preference });
  apply(preference);
}

export function cycleTheme() {
  const order = ["system", "light", "dark"];
  setTheme(order[(order.indexOf(currentTheme()) + 1) % order.length]);
}

export function onThemeChange(fn) {
  listeners.add(fn);
}

export function initTheme() {
  apply(currentTheme());
  media.addEventListener("change", () => {
    if (currentTheme() === "system") apply("system");
  });
}
