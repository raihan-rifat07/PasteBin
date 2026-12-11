import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

interface GateCardProps {
  iconName: string;
  title: string;
  text: string;
  placeholder: string;
  button: string;
  error?: string;
  onSubmit: (value: string) => void | Promise<void>;
}

export function GateCard({ iconName, title, text, placeholder, button, error, onSubmit }: GateCardProps) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <section className="card locked-state">
      <Icon name={iconName} size={26} />
      <h2>{title}</h2>
      <p className="muted">{text}</p>
      <form
        className="unlock-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const trimmed = value.trim();
          if (!trimmed) return;
          setBusy(true);
          await onSubmit(trimmed);
          setBusy(false);
        }}
      >
        <input
          type="password"
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-label={placeholder}
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className="primary" disabled={busy}>
          <Icon name="unlock" size={15} />
          {button}
        </button>
      </form>
      {error ? (
        <p className="error">
          <Icon name="alert" size={14} />
          {error}
        </p>
      ) : null}
    </section>
  );
}
