import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useRouter } from "@/lib/router";
import { cycleTheme } from "@/lib/theme";

interface Command {
  label: string;
  icon: string;
  run: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { navigate } = useRouter();
  const [query, setQuery] = useState("");
  const [hover, setHover] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: Command[] = [
    { label: "New paste", icon: "plus", run: () => navigate("/") },
    { label: "Explore public pastes", icon: "compass", run: () => navigate("/explore") },
    { label: "My pastes", icon: "user", run: () => navigate("/account") },
    { label: "Settings", icon: "sliders", run: () => navigate("/account#settings") },
    { label: "Pastebin.com bridge", icon: "layers", run: () => navigate("/bridge") },
    { label: "API & CLI docs", icon: "book", run: () => navigate("/docs") },
    { label: "Switch theme", icon: "sun", run: cycleTheme },
  ];

  const q = query.trim();
  const shown = commands.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
  if (/^[A-Za-z0-9_-]{3,40}$/.test(q) && !shown.length) {
    shown.push({ label: `Open paste ${q}`, icon: "file", run: () => navigate(`/p/${q}`) });
  }

  useEffect(() => {
    if (open) {
      setQuery("");
      setHover(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  if (!open) return null;

  const runItem = (item: Command) => {
    onClose();
    item.run();
  };

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Command palette">
        <input
          type="text"
          placeholder="Type a command or paste an ID…"
          autoComplete="off"
          spellCheck={false}
          aria-label="Command palette"
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setHover(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHover((h) => Math.min(shown.length - 1, h + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHover((h) => Math.max(0, h - 1));
            } else if (e.key === "Enter" && shown[hover]) {
              e.preventDefault();
              runItem(shown[hover]);
            } else if (e.key === "Escape") {
              onClose();
            }
          }}
        />
        <div className="palette-list">
          {shown.map((item, index) => (
            <button
              key={item.label}
              type="button"
              className={`palette-item${index === hover ? " hover" : ""}`}
              onClick={() => runItem(item)}
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
