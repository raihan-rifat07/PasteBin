import { createContext, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

export interface BarAction {
  id?: string;
  label: string;
  icon: string;
  primary?: boolean;
  danger?: boolean;
  title?: string;
  href?: string;
  external?: boolean;
  disabled?: boolean;
  busy?: boolean;
  busyLabel?: string;
  onClick?: () => void;
}

export type BarItem = BarAction | "sep";

export const ActionBarContext = createContext<{ setActions: (actions: BarItem[] | null) => void }>({
  setActions: () => {},
});

export function ActionBarProvider({ children }: { children: ReactNode }) {
  const [actions, setActions] = useState<BarItem[] | null>(null);
  return (
    <ActionBarContext.Provider value={{ setActions }}>
      {children}
      {actions && actions.length ? (
        <div className="abar" role="toolbar" aria-label="Actions">
          {actions.map((action, i) => {
            if (action === "sep") return <span key={i} className="sep" />;
            const classes = ["act", action.primary ? "primary-act" : "", action.danger ? "danger-act" : ""]
              .filter(Boolean)
              .join(" ");
            const label = action.busy && action.busyLabel ? action.busyLabel : action.label;
            const children = (
              <>
                <Icon name={action.busy ? "loader" : action.icon} size={16} className={action.busy ? "spin" : undefined} />
                <span className="lbl">{label}</span>
              </>
            );
            return action.href ? (
              <a
                key={i}
                className={classes}
                title={action.title || action.label}
                aria-label={action.label}
                href={action.href}
                target={action.external ? "_blank" : undefined}
                rel={action.external ? "noopener noreferrer" : undefined}
              >
                {children}
              </a>
            ) : (
              <button
                key={i}
                type="button"
                className={classes}
                title={action.title || action.label}
                aria-label={action.label}
                disabled={action.disabled || action.busy}
                onClick={action.onClick}
              >
                {children}
              </button>
            );
          })}
        </div>
      ) : null}
    </ActionBarContext.Provider>
  );
}
