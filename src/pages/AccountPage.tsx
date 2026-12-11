import { useEffect, useRef, useState, type ReactNode } from "react";
import { useActionBar } from "@/hooks/useActionBar";
import { Dropdown, type DropdownOption } from "@/components/ui/Dropdown";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/services/api";
import { copyText, saveFile } from "@/lib/dom";
import { expiryText, formatBytes, formatDateTime } from "@/lib/format";
import { useRouter } from "@/lib/router";
import {
  clearHistory,
  getHistory,
  getSettings,
  removeHistory,
  replaceHistory,
  saveSettings,
} from "@/lib/store";
import { currentTheme, setTheme } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { HistoryEntry, ServerStatus, ThemePreference, Visibility } from "@/types";

type Tab = "mine" | "settings" | "stats";

function Field({ label, iconName, children }: { label: string; iconName: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">
        <Icon name={iconName} size={13} />
        {label}
      </span>
      {children}
    </label>
  );
}

function MinePanel({ entries, onChanged }: { entries: HistoryEntry[]; onChanged: () => void }) {
  const { navigate } = useRouter();
  if (!entries.length) {
    return (
      <section className="card">
        <p className="muted empty">
          <Icon name="clipboard" size={14} />
          Pastes you create in this browser show up here with their delete token.
        </p>
      </section>
    );
  }
  return (
    <section className="card">
      <ul className="mine-list">
        {entries.map((e) => (
          <li key={e.id}>
            <div className="grow">
              <a href={`/p/${e.id}`} className="paste-title">
                {e.title || e.id}
              </a>
              <div className="paste-meta">
                <span className="badge">{e.language || "text"}</span>
                {e.encrypted ? (
                  <span className="badge subtle">
                    <Icon name="lock" size={11} />
                    encrypted
                  </span>
                ) : null}
                {e.protected ? (
                  <span className="badge subtle">
                    <Icon name="key" size={11} />
                    password
                  </span>
                ) : null}
                <span className="muted small">{e.created_at ? formatDateTime(e.created_at) : ""}</span>
                <span className="muted small">{expiryText(e.expires_at || null)}</span>
              </div>
            </div>
            <div className="mine-actions">
              <button
                type="button"
                className="mini"
                onClick={async () => toast((await copyText(`${location.origin}/p/${e.id}`)) ? "Link copied" : "Copy failed")}
              >
                <Icon name="link" size={13} />
                link
              </button>
              <button
                type="button"
                className="mini"
                onClick={async () => toast((await copyText(e.delete_token || "")) ? "Delete token copied" : "Copy failed")}
              >
                <Icon name="key" size={13} />
                token
              </button>
              <button type="button" className="mini" onClick={() => navigate(`/edit/${e.id}`)}>
                <Icon name="edit" size={13} />
                edit
              </button>
              <button
                type="button"
                className="mini danger"
                onClick={async () => {
                  if (!window.confirm("Delete this paste from the server?")) return;
                  try {
                    await api.remove(e.id, e.delete_token || "");
                  } catch (cause) {
                    if ((cause as { code?: string }).code !== "NOT_FOUND") {
                      toast(cause instanceof Error ? cause.message : "Delete failed.", "error");
                      return;
                    }
                  }
                  removeHistory(e.id);
                  toast("Deleted");
                  onChanged();
                }}
              >
                <Icon name="trash" size={13} />
                delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SettingsPanel({ onHistoryChanged }: { onHistoryChanged: () => void }) {
  const s = getSettings();
  const [apiKey, setApiKey] = useState(s.apiKey);
  const [language, setLanguage] = useState(s.language);
  const [languageOptions, setLanguageOptions] = useState<DropdownOption[]>([
    { value: "auto", label: "Auto-detect" },
    { value: "markdown", label: "Markdown" },
  ]);
  const [expire, setExpire] = useState(s.expire);
  const [expiryOptions, setExpiryOptions] = useState<DropdownOption[]>([{ value: s.expire, label: s.expire }]);
  const [visibility, setVisibility] = useState<Visibility>(s.visibility);
  const [theme, setThemeState] = useState<ThemePreference>(currentTheme());
  const [burn, setBurn] = useState(s.burn);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.languages()
      .then((r) => setLanguageOptions([{ value: "auto", label: "Auto-detect" }, ...r.languages.map((l) => ({ value: l.id, label: l.label }))]))
      .catch(() => {});
    api.expiry()
      .then((r) => setExpiryOptions(r.presets))
      .catch(() => {});
  }, []);

  return (
    <section className="card stack">
      <div className="editor-options">
        <Field label="API key" iconName="key">
          <input
            className="field-input"
            type="password"
            placeholder="optional"
            autoComplete="off"
            spellCheck={false}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
        </Field>
        <Field label="Default language" iconName="code">
          <Dropdown
            options={languageOptions}
            value={language}
            iconName="code"
            searchable
            onChange={(v) => {
              setLanguage(v);
              saveSettings({ language: v });
            }}
          />
        </Field>
        <Field label="Default expiry" iconName="hourglass">
          <Dropdown
            options={expiryOptions}
            value={expire}
            iconName="hourglass"
            onChange={(v) => {
              setExpire(v);
              saveSettings({ expire: v });
            }}
          />
        </Field>
        <Field label="Default visibility" iconName="globe">
          <Dropdown
            options={[
              { value: "unlisted", label: "Unlisted" },
              { value: "public", label: "Public" },
              { value: "encrypted", label: "Encrypted" },
            ]}
            value={visibility}
            iconName="globe"
            onChange={(v) => {
              setVisibility(v as Visibility);
              saveSettings({ visibility: v as Visibility });
            }}
          />
        </Field>
        <Field label="Theme" iconName="sun">
          <Dropdown
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            value={theme}
            iconName="sun"
            onChange={(v) => {
              setThemeState(v as ThemePreference);
              setTheme(v as ThemePreference);
            }}
          />
        </Field>
        <label className="switch">
          <input
            type="checkbox"
            checked={burn}
            onChange={(e) => {
              setBurn(e.target.checked);
              saveSettings({ burn: e.target.checked });
            }}
          />
          <span>Burn after read by default</span>
        </label>
      </div>
      <div className="row">
        <button
          type="button"
          className="primary"
          onClick={() => {
            saveSettings({ apiKey: apiKey.trim() });
            toast("Settings saved");
          }}
        >
          <Icon name="check" size={15} />
          Save API key
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => saveFile("pastebin-history.json", JSON.stringify(getHistory(), null, 2))}
        >
          <Icon name="download" size={14} />
          export history
        </button>
        <button type="button" className="ghost" onClick={() => importRef.current?.click()}>
          <Icon name="upload" size={14} />
          import history
        </button>
        <button
          type="button"
          className="ghost danger"
          onClick={() => {
            if (!window.confirm("Forget all locally stored pastes and delete tokens?")) return;
            clearHistory();
            toast("Local history cleared");
            onHistoryChanged();
          }}
        >
          <Icon name="trash" size={14} />
          clear history
        </button>
        <input
          type="file"
          accept="application/json"
          hidden
          ref={importRef}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            try {
              const list = JSON.parse(await file.text()) as HistoryEntry[];
              if (!Array.isArray(list)) throw new Error("not a list");
              const merged = new Map(getHistory().map((x) => [x.id, x]));
              for (const item of list) if (item && item.id) merged.set(item.id, item);
              replaceHistory([...merged.values()]);
              toast("History imported");
              onHistoryChanged();
            } catch {
              toast("That file is not a valid history export", "error");
            }
          }}
        />
      </div>
      <p className="muted small">Settings, delete tokens and history live only in this browser's local storage.</p>
    </section>
  );
}

function StatsPanel() {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api.status().then(setStatus).catch(() => setFailed(true));
  }, []);

  if (failed) {
    return (
      <div className="stack">
        <p className="error">
          <Icon name="alert" size={14} />
          Could not load stats.
        </p>
      </div>
    );
  }
  if (!status) {
    return (
      <div className="stack">
        <p className="muted">
          <Icon name="loader" size={14} className="spin" />
          loading…
        </p>
      </div>
    );
  }
  const tile = (value: string, label: string) => (
    <div className="stat" key={label}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
  return (
    <div className="stack">
      <div className="grid-2">
        {tile(String(status.total_pastes), "pastes stored")}
        {tile(formatBytes(status.total_bytes), "storage used")}
        {tile(String(status.total_views), "total views")}
        {tile(String(status.public_pastes), "public")}
        {tile(String(status.encrypted_pastes), "end-to-end encrypted")}
        {tile(String(status.protected_pastes), "password protected")}
      </div>
      <section className="card">
        <h2 className="section-title">
          <Icon name="code" size={16} />
          Top languages
        </h2>
        {status.top_languages.length ? (
          <div className="chips" style={{ justifyContent: "flex-start" }}>
            {status.top_languages.map((l) => (
              <span key={l.language} className="chip">
                {l.language} · {l.count}
              </span>
            ))}
          </div>
        ) : (
          <p className="muted">No pastes yet.</p>
        )}
      </section>
      <p className="muted small">
        Server v{status.version} · API key {status.create_requires_api_key ? "required to create" : "optional"} ·
        pastebin.com bridge {status.pastebin_bridge ? "configured" : "needs a dev key"}
      </p>
    </div>
  );
}

export function AccountPage() {
  const { navigate } = useRouter();
  const [tab, setTab] = useState<Tab>(location.hash === "#settings" ? "settings" : "mine");
  const [entries, setEntries] = useState<HistoryEntry[]>(() => getHistory());

  useActionBar([{ label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") }], []);

  const tabs: [Tab, string, string][] = [
    ["mine", "My pastes", "list"],
    ["settings", "Settings", "sliders"],
    ["stats", "Server stats", "bars"],
  ];

  return (
    <div className="page account">
      <h1>
        <Icon name="user" size={22} />
        My pastes
      </h1>
      <div className="seg" role="tablist">
        {tabs.map(([name, label, iconName]) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            className={tab === name ? "active" : undefined}
            onClick={() => setTab(name)}
          >
            <Icon name={iconName} size={14} />
            {label}
          </button>
        ))}
      </div>
      <div className="stack">
        {tab === "mine" ? (
          <MinePanel entries={entries} onChanged={() => setEntries(getHistory())} />
        ) : tab === "settings" ? (
          <SettingsPanel onHistoryChanged={() => setEntries(getHistory())} />
        ) : (
          <StatsPanel />
        )}
      </div>
    </div>
  );
}
