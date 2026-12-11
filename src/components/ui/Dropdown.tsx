import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
}

interface DropdownProps {
  options: DropdownOption[];
  value: string;
  onChange?: (value: string) => void;
  iconName?: string;
  searchable?: boolean;
  up?: boolean;
  placeholder?: string;
}

// Only one dropdown menu open at a time, like the original.
let closeOpen: (() => void) | null = null;

export function Dropdown({ options, value, onChange, iconName, searchable, up, placeholder }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hover, setHover] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);
  const showSearch = !!searchable && options.length > 8;
  const q = query.trim().toLowerCase();
  const shown = q
    ? options.filter((o) => o.label.toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q))
    : options;

  const close = () => {
    setOpen(false);
    if (closeOpen === close) closeOpen = null;
  };

  const openMenu = () => {
    if (closeOpen && closeOpen !== close) closeOpen();
    closeOpen = close;
    setHover(-1);
    setQuery("");
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close();
    };
    document.addEventListener("click", onDocClick);
    if (showSearch) searchRef.current?.focus();
    listRef.current?.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
    return () => document.removeEventListener("click", onDocClick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const choose = (next: string) => {
    close();
    onChange?.(next);
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key) && document.activeElement === buttonRef.current) {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      buttonRef.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setHover((h) => {
        const next = Math.min(shown.length - 1, h + 1);
        requestAnimationFrame(() => listRef.current?.querySelector(".hover")?.scrollIntoView({ block: "nearest" }));
        return next;
      });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHover((h) => {
        const next = Math.max(0, h - 1);
        requestAnimationFrame(() => listRef.current?.querySelector(".hover")?.scrollIntoView({ block: "nearest" }));
        return next;
      });
    } else if (event.key === "Enter" && hover >= 0 && shown[hover]) {
      event.preventDefault();
      choose(shown[hover].value);
    }
  };

  return (
    <div className={`dd${up ? " up" : ""}${open ? " open" : ""}`} ref={rootRef} onKeyDown={onKey}>
      <button
        type="button"
        className="dd-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        ref={buttonRef}
        onClick={() => (open ? close() : openMenu())}
      >
        {iconName ? <Icon name={iconName} size={15} /> : null}
        <span className="dd-value">{selected ? selected.label : placeholder || "Select"}</span>
        <Icon name="chevron" size={14} className="chev" />
      </button>
      {open ? (
        <div className="dd-menu">
          {showSearch ? (
            <input
              className="dd-search"
              type="text"
              placeholder="Search…"
              autoComplete="off"
              spellCheck={false}
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHover(0);
              }}
            />
          ) : null}
          <div className="dd-list" ref={listRef}>
            {shown.length === 0 ? <div className="dd-empty">No matches</div> : null}
            {shown.map((opt, index) => (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={opt.value === value}
                className={`dd-opt${opt.value === value ? " selected" : ""}${index === hover ? " hover" : ""}`}
                data-value={opt.value}
                onClick={() => choose(opt.value)}
              >
                {opt.label}
                {opt.hint ? <span className="opt-hint">{opt.hint}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
