import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useRouter } from "@/lib/router";
import { currentTheme, cycleTheme, onThemeChange } from "@/lib/theme";
import type { ThemePreference } from "@/types";

const LINKS = [
  { path: "/", label: "New", icon: "plus", cta: true },
  { path: "/explore", label: "Explore", icon: "compass", cta: false },
  { path: "/account", label: "My pastes", icon: "user", cta: false },
  { path: "/bridge", label: "Bridge", icon: "layers", cta: false },
  { path: "/docs", label: "Docs", icon: "book", cta: false },
];

const THEME_ICON: Record<ThemePreference, string> = { light: "sun", dark: "moon", system: "monitor" };

export function Navbar({ onPalette }: { onPalette: () => void }) {
  const { path, navigate } = useRouter();
  const [theme, setThemeState] = useState<ThemePreference>(currentTheme());

  useEffect(() => onThemeChange(setThemeState), []);

  const isActive = (target: string) =>
    target === "/" ? path === "/" : path === target || path.startsWith(`${target}/`);

  return (
    <nav className="fnav" aria-label="Primary">
      <a
        href="/"
        className="brand"
        aria-label="PasteBin home"
        onClick={(e) => {
          e.preventDefault();
          navigate("/");
        }}
      >
        <Icon name="clipboard" size={18} />
        <span className="brand-name">PasteBin</span>
      </a>
      <span className="sep" />
      {LINKS.map((link) => (
        <a
          key={link.path}
          href={link.path}
          data-path={link.path}
          className={`nav-item${link.cta ? " cta" : ""}${!link.cta && isActive(link.path) ? " active" : ""}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(link.path);
          }}
        >
          <Icon name={link.icon} size={15} />
          <span className="lbl">{link.label}</span>
        </a>
      ))}
      <span className="sep" />
      <button
        type="button"
        className="nav-item"
        title="Command palette (Ctrl/Cmd+K)"
        aria-label="Command palette"
        onClick={onPalette}
      >
        <Icon name="command" size={15} />
        <span className="lbl kbd">K</span>
      </button>
      <button
        type="button"
        className="nav-item"
        title={`Theme: ${theme}`}
        aria-label="Switch theme"
        onClick={cycleTheme}
      >
        <Icon name={THEME_ICON[theme] || "monitor"} size={15} />
      </button>
    </nav>
  );
}
