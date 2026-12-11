import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { initTheme, onThemeChange, resolvedTheme } from "@/lib/theme";
import "@/styles/style.css";

initTheme();

// Keep sileo toasts on the app's resolved theme (light/dark). 'system'
// follows the OS; sileo itself only resolves 'system' via matchMedia, so
// resolve it here the same way theme.ts does.
function applyToastTheme() {
  if (window.sileo) window.sileo.init({ theme: resolvedTheme() });
}
applyToastTheme();
onThemeChange(() => applyToastTheme());

const root = document.getElementById("app");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
