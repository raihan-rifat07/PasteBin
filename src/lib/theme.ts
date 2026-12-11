import { getSettings, saveSettings } from "./store";
import type { ThemePreference } from "@/types";

const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<(preference: ThemePreference) => void>();

export function currentTheme(): ThemePreference {
  return getSettings().theme;
}

export function resolvedTheme(preference: ThemePreference = currentTheme()): "light" | "dark" {
  return preference === "system" ? (media.matches ? "dark" : "light") : preference;
}

function apply(preference: ThemePreference): void {
  const resolved = resolvedTheme(preference);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  listeners.forEach((fn) => fn(preference));
}

export function setTheme(preference: ThemePreference): void {
  saveSettings({ theme: preference });
  apply(preference);
}

export function cycleTheme(): void {
  const order: ThemePreference[] = ["system", "light", "dark"];
  setTheme(order[(order.indexOf(currentTheme()) + 1) % order.length]);
}

export function onThemeChange(fn: (preference: ThemePreference) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function initTheme(): void {
  apply(currentTheme());
  media.addEventListener("change", () => {
    if (currentTheme() === "system") apply("system");
  });
}
