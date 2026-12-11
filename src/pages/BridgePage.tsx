import { useEffect, useState, type ReactNode } from "react";
import { useActionBar } from "@/hooks/useActionBar";
import { Dropdown, type DropdownOption } from "@/components/ui/Dropdown";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/services/api";
import { copyText } from "@/lib/dom";
import { useRouter } from "@/lib/router";
import { addHistory, getBridge, saveBridge } from "@/lib/store";
import { toast } from "@/lib/toast";
import type { BridgeItem } from "@/types";

const EXPIRY: DropdownOption[] = [
  { value: "never", label: "Never" }, { value: "5m", label: "5 minutes" }, { value: "10m", label: "10 minutes" },
  { value: "1h", label: "1 hour" }, { value: "1d", label: "1 day" }, { value: "1w", label: "1 week" },
  { value: "2w", label: "2 weeks" }, { value: "1m", label: "1 month" }, { value: "6m", label: "6 months" },
  { value: "1y", label: "1 year" },
];

type Tab = "create" | "fetch" | "trends" | "account";
type Output =
  | { kind: "none" }
  | { kind: "list"; items: BridgeItem[] }
  | { kind: "error"; message: string }
  | { kind: "created"; url: string }
  | { kind: "text"; text: string };

function bridgeHeaders(): Record<string, string> {
  const b = getBridge();
  const out: Record<string, string> = {};
  if (b.devKey) out["X-Pastebin-Dev-Key"] = b.devKey;
  if (b.userKey) out["X-Pastebin-User-Key"] = b.userKey;
  return out;
}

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

export function BridgePage() {
  const { navigate } = useRouter();
  const [tab, setTab] = useState<Tab>("create");
  const [out, setOut] = useState<Output>({ kind: "none" });
  const [devKey, setDevKey] = useState(getBridge().devKey);
  const [signedInAs, setSignedInAs] = useState(getBridge().userKey ? getBridge().username || "user" : "");

  useActionBar([{ label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") }], []);

  const showError = (cause: unknown) =>
    setOut({ kind: "error", message: cause instanceof Error ? cause.message : "Request failed." });

  const importItem = async (item: { id: string }) => {
    try {
      const paste = await api.importFrom(item.id, { visibility: "unlisted", expire: "1w" });
      addHistory({
        id: paste.id,
        title: paste.title,
        language: paste.language,
        delete_token: paste.delete_token,
        created_at: paste.created_at,
        expires_at: paste.expires_at,
        visibility: paste.visibility,
      });
      toast("Imported");
      navigate(`/p/${paste.id}`);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Import failed.", "error");
    }
  };

  const itemRow = (item: BridgeItem) => (
    <li key={item.id}>
      <div className="grow">
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="paste-title">
          {item.title || item.id}
        </a>
        <div className="paste-meta">
          {item.format ? <span className="badge">{item.format}</span> : null}
          {item.views !== null && item.views !== undefined ? (
            <span className="meta-item">
              <Icon name="eye" size={13} />
              {String(item.views)}
            </span>
          ) : null}
          {item.size_bytes !== null && item.size_bytes !== undefined ? (
            <span className="muted small">{item.size_bytes} B</span>
          ) : null}
          <span className="paste-id">{item.id}</span>
        </div>
      </div>
      <div className="mine-actions">
        <button
          type="button"
          className="mini"
          onClick={async () => toast((await copyText(item.url)) ? "Link copied" : "Copy failed")}
        >
          <Icon name="link" size={13} />
          link
        </button>
        <button type="button" className="mini" onClick={() => void importItem(item)}>
          <Icon name="download" size={13} />
          import
        </button>
      </div>
    </li>
  );

  const tabs: [Tab, string, string][] = [
    ["create", "Create", "plus"],
    ["fetch", "Fetch", "download"],
    ["trends", "Trending", "trending"],
    ["account", "Account", "user"],
  ];

  return (
    <div className="page">
      <h1>
        <Icon name="layers" size={22} />
        pastebin.com bridge
      </h1>
      <p className="muted">
        Create, read, list and import pastes on pastebin.com through your own server. Your developer key is sent only
        with these requests.
      </p>
      <section className="card stack">
        <Field label="Developer key" iconName="key">
          <input
            className="field-input"
            type="password"
            placeholder="pastebin.com developer API key"
            autoComplete="off"
            spellCheck={false}
            value={devKey}
            onChange={(e) => setDevKey(e.target.value)}
          />
        </Field>
        <div className="row">
          <button
            type="button"
            className="ghost"
            onClick={() => {
              saveBridge({ devKey: devKey.trim() });
              toast("Developer key saved locally");
            }}
          >
            <Icon name="check" size={14} />
            Save key
          </button>
          <span className="muted small">{signedInAs ? `Signed in as ${signedInAs}` : "Not signed in"}</span>
        </div>
      </section>

      <div className="seg" role="tablist">
        {tabs.map(([name, label, iconName]) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            className={tab === name ? "active" : undefined}
            onClick={() => {
              setTab(name);
              setOut({ kind: "none" });
            }}
          >
            <Icon name={iconName} size={14} />
            {label}
          </button>
        ))}
      </div>

      <div className="stack">
        {tab === "create" ? (
          <CreatePanel
            onCreated={(url) => setOut({ kind: "created", url })}
            onError={showError}
          />
        ) : tab === "fetch" ? (
          <FetchPanel
            onText={(text) => setOut({ kind: "text", text })}
            onImport={(id) => void importItem({ id })}
            onError={showError}
          />
        ) : tab === "trends" ? (
          <section className="card stack">
            <p className="muted">The most popular pastes on pastebin.com right now.</p>
            <div className="row">
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  try {
                    setOut({ kind: "list", items: await api.bridge<BridgeItem[]>("trends", undefined, bridgeHeaders()) });
                  } catch (cause) {
                    showError(cause);
                  }
                }}
              >
                <Icon name="trending" size={15} />
                Load trending
              </button>
            </div>
          </section>
        ) : (
          <AccountPanel
            onSignedIn={(username) => setSignedInAs(username)}
            onSignedOut={() => setSignedInAs("")}
            onList={(items) => setOut({ kind: "list", items })}
            onText={(text) => setOut({ kind: "text", text })}
            onError={showError}
          />
        )}
      </div>

      <div className="stack">
        {out.kind === "list" ? (
          out.items.length ? (
            <section className="card">
              <ul className="mine-list">{out.items.map(itemRow)}</ul>
            </section>
          ) : (
            <p className="muted empty">Nothing to show.</p>
          )
        ) : out.kind === "error" ? (
          <p className="error">
            <Icon name="alert" size={14} />
            {out.message}
          </p>
        ) : out.kind === "created" ? (
          <section className="card created-card">
            <strong>Created on pastebin.com</strong>
            <a href={out.url} target="_blank" rel="noopener noreferrer">
              {out.url}
            </a>
            <div className="row">
              <button
                type="button"
                className="mini"
                onClick={async () => toast((await copyText(out.url)) ? "Link copied" : "Copy failed")}
              >
                <Icon name="copy" size={13} />
                copy link
              </button>
            </div>
          </section>
        ) : out.kind === "text" ? (
          <pre className="result-box">{out.text}</pre>
        ) : null}
      </div>
    </div>
  );
}

function CreatePanel({ onCreated, onError }: { onCreated: (url: string) => void; onError: (cause: unknown) => void }) {
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState("text");
  const [formatOptions, setFormatOptions] = useState<DropdownOption[]>([{ value: "text", label: "Plain text" }]);
  const [visibility, setVisibility] = useState("unlisted");
  const [expire, setExpire] = useState("1d");

  useEffect(() => {
    api.bridge<{ formats: string[] }>("formats")
      .then((r) => setFormatOptions(r.formats.map((f) => ({ value: f, label: f }))))
      .catch(() => {});
  }, []);

  return (
    <section className="card stack">
      <textarea
        className="editor-textarea field-input"
        spellCheck={false}
        placeholder="Content to send to pastebin.com"
        style={{ minHeight: "160px" }}
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <div className="editor-options">
        <Field label="Title" iconName="tag">
          <input
            className="field-input"
            type="text"
            placeholder="Title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field label="Format" iconName="code">
          <Dropdown options={formatOptions} value={format} iconName="code" searchable onChange={setFormat} />
        </Field>
        <Field label="Visibility" iconName="globe">
          <Dropdown
            options={[
              { value: "unlisted", label: "Unlisted" },
              { value: "public", label: "Public" },
              { value: "private", label: "Private (needs login)" },
            ]}
            value={visibility}
            iconName="globe"
            onChange={setVisibility}
          />
        </Field>
        <Field label="Expires" iconName="hourglass">
          <Dropdown options={EXPIRY} value={expire} iconName="hourglass" onChange={setExpire} />
        </Field>
      </div>
      <div className="row">
        <button
          type="button"
          className="primary"
          onClick={async () => {
            try {
              const res = await api.bridge<{ url: string }>(
                "paste",
                { content, title: title || undefined, language: format, visibility, expire },
                bridgeHeaders(),
              );
              onCreated(res.url);
            } catch (cause) {
              onError(cause);
            }
          }}
        >
          <Icon name="upload" size={15} />
          Send to pastebin.com
        </button>
      </div>
    </section>
  );
}

function FetchPanel({
  onText,
  onImport,
  onError,
}: {
  onText: (text: string) => void;
  onImport: (id: string) => void;
  onError: (cause: unknown) => void;
}) {
  const [id, setId] = useState("");
  const idOf = () => {
    const v = id.trim();
    try {
      const u = new URL(/^https?:/i.test(v) ? v : `https://${v}`);
      return u.pathname.split("/").filter(Boolean).pop() || v;
    } catch {
      return v;
    }
  };
  return (
    <section className="card stack">
      <input
        className="field-input"
        type="text"
        placeholder="Paste ID or pastebin.com URL"
        spellCheck={false}
        value={id}
        onChange={(e) => setId(e.target.value)}
      />
      <div className="row">
        <button
          type="button"
          className="primary"
          onClick={async () => {
            try {
              onText(await api.bridge<string>(`raw/${encodeURIComponent(idOf())}`, undefined, bridgeHeaders()));
            } catch (cause) {
              onError(cause);
            }
          }}
        >
          <Icon name="code" size={15} />
          Fetch raw
        </button>
        <button type="button" className="ghost" onClick={() => onImport(idOf())}>
          <Icon name="download" size={14} />
          Import into PasteBin
        </button>
      </div>
    </section>
  );
}

function AccountPanel({
  onSignedIn,
  onSignedOut,
  onList,
  onText,
  onError,
}: {
  onSignedIn: (username: string) => void;
  onSignedOut: () => void;
  onList: (items: BridgeItem[]) => void;
  onText: (text: string) => void;
  onError: (cause: unknown) => void;
}) {
  const [user, setUser] = useState(getBridge().username);
  const [pass, setPass] = useState("");
  return (
    <section className="card stack">
      <div className="editor-options">
        <input
          className="field-input"
          type="text"
          placeholder="pastebin.com username"
          autoComplete="username"
          value={user}
          onChange={(e) => setUser(e.target.value)}
        />
        <input
          className="field-input"
          type="password"
          placeholder="password"
          autoComplete="current-password"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
        />
      </div>
      <div className="row">
        <button
          type="button"
          className="primary"
          onClick={async () => {
            try {
              const res = await api.bridge<{ user_key: string }>("login", { username: user, password: pass }, bridgeHeaders());
              saveBridge({ userKey: res.user_key, username: user });
              setPass("");
              onSignedIn(user);
              toast("Signed in");
            } catch (cause) {
              onError(cause);
            }
          }}
        >
          <Icon name="key" size={15} />
          Sign in
        </button>
        <button
          type="button"
          className="ghost"
          onClick={async () => {
            try {
              onList(await api.bridge<BridgeItem[]>("pastes", { limit: 50 }, bridgeHeaders()));
            } catch (cause) {
              onError(cause);
            }
          }}
        >
          <Icon name="list" size={14} />
          My pastes
        </button>
        <button
          type="button"
          className="ghost"
          onClick={async () => {
            try {
              const info = await api.bridge<Record<string, unknown>>("user", {}, bridgeHeaders());
              onText(JSON.stringify(info, null, 2));
            } catch (cause) {
              onError(cause);
            }
          }}
        >
          <Icon name="user" size={14} />
          Account info
        </button>
        <button
          type="button"
          className="ghost danger"
          onClick={() => {
            saveBridge({ userKey: "", username: "" });
            onSignedOut();
            toast("Signed out");
          }}
        >
          <Icon name="x" size={14} />
          Sign out
        </button>
      </div>
    </section>
  );
}
