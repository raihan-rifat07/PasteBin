import { h, clear, copyText } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api } from "../lib/api.js";
import { getBridge, saveBridge, addHistory } from "../lib/store.js";
import { dropdown } from "../components/dropdown.js";
import { setActionBar } from "../components/actionbar.js";
import { toast } from "../components/toast.js";
import { navigate } from "../router.js";

const EXPIRY = [
  { value: "never", label: "Never" }, { value: "10m", label: "10 minutes" }, { value: "1h", label: "1 hour" },
  { value: "1d", label: "1 day" }, { value: "1w", label: "1 week" }, { value: "2w", label: "2 weeks" },
  { value: "1m", label: "1 month" }, { value: "6m", label: "6 months" }, { value: "1y", label: "1 year" },
];

function headers() {
  const b = getBridge();
  const out = {};
  if (b.devKey) out["X-Pastebin-Dev-Key"] = b.devKey;
  if (b.userKey) out["X-Pastebin-User-Key"] = b.userKey;
  return out;
}

function itemRow(item, onImport) {
  return h("li", null,
    h("div", { class: "grow" },
      h("a", { href: item.url, target: "_blank", rel: "noopener noreferrer", class: "paste-title" }, item.title || item.id),
      h("div", { class: "paste-meta" },
        item.format ? h("span", { class: "badge" }, item.format) : null,
        item.views !== null ? h("span", { class: "meta-item" }, icon("eye", 13), String(item.views)) : null,
        item.size_bytes !== null ? h("span", { class: "muted small" }, `${item.size_bytes} B`) : null,
        h("span", { class: "paste-id" }, item.id))),
    h("div", { class: "mine-actions" },
      h("button", { type: "button", class: "mini", onclick: async () => toast((await copyText(item.url)) ? "Link copied" : "Copy failed") }, icon("link", 13), "link"),
      h("button", { type: "button", class: "mini", onclick: () => onImport(item) }, icon("download", 13), "import")));
}

export async function bridgeView(outlet) {
  const page = h("div", { class: "page" });
  outlet.append(page);

  let tab = "create";
  const b = getBridge();
  const body = h("div", { class: "stack" });
  const seg = h("div", { class: "seg", role: "tablist" });
  const out = h("div", { class: "stack" });

  const devKey = h("input", { class: "field-input", type: "password", placeholder: "pastebin.com developer API key", autocomplete: "off", spellcheck: "false", value: b.devKey });
  const status = h("span", { class: "muted small" }, b.userKey ? `Signed in as ${b.username || "user"}` : "Not signed in");

  async function importItem(item) {
    try {
      const paste = await api.importFrom(item.id, { visibility: "unlisted", expire: "1w" });
      addHistory({ id: paste.id, title: paste.title, language: paste.language, delete_token: paste.delete_token, created_at: paste.created_at, expires_at: paste.expires_at, visibility: paste.visibility });
      toast("Imported");
      navigate(`/p/${paste.id}`);
    } catch (cause) {
      toast(cause.message, "error");
    }
  }

  function showList(items) {
    clear(out);
    out.append(items.length
      ? h("section", { class: "card" }, h("ul", { class: "mine-list" }, items.map((i) => itemRow(i, importItem))))
      : h("p", { class: "muted empty" }, "Nothing to show."));
  }

  function showError(cause) {
    clear(out);
    out.append(h("p", { class: "error" }, icon("alert", 14), cause.message));
  }

  function createPanel() {
    const content = h("textarea", { class: "editor-textarea field-input", spellcheck: "false", placeholder: "Content to send to pastebin.com", style: { minHeight: "160px" } });
    const title = h("input", { class: "field-input", type: "text", placeholder: "Title (optional)" });
    const format = dropdown({ options: [{ value: "text", label: "Plain text" }], value: "text", iconName: "code", searchable: true });
    api.bridge("formats").then((r) => format.setOptions(r.formats.map((f) => ({ value: f, label: f })))).catch(() => {});
    const visibility = dropdown({ options: [{ value: "unlisted", label: "Unlisted" }, { value: "public", label: "Public" }, { value: "private", label: "Private (needs login)" }], value: "unlisted", iconName: "globe" });
    const expire = dropdown({ options: EXPIRY, value: "1d", iconName: "hourglass" });
    const field = (label, iconName, control) => h("label", { class: "field" }, h("span", { class: "field-label" }, icon(iconName, 13), label), control);
    return h("section", { class: "card stack" },
      content,
      h("div", { class: "editor-options" }, field("Title", "tag", title), field("Format", "code", format.root), field("Visibility", "globe", visibility.root), field("Expires", "hourglass", expire.root)),
      h("div", { class: "row" }, h("button", { type: "button", class: "primary", onclick: async () => {
        try {
          const res = await api.bridge("paste", { content: content.value, title: title.value || undefined, language: format.value, visibility: visibility.value, expire: expire.value }, headers());
          clear(out);
          out.append(h("section", { class: "card created-card" }, h("strong", null, "Created on pastebin.com"), h("a", { href: res.url, target: "_blank", rel: "noopener noreferrer" }, res.url),
            h("div", { class: "row" }, h("button", { type: "button", class: "mini", onclick: async () => toast((await copyText(res.url)) ? "Link copied" : "Copy failed") }, icon("copy", 13), "copy link"))));
        } catch (cause) {
          showError(cause);
        }
      } }, icon("upload", 15), "Send to pastebin.com")));
  }

  function fetchPanel() {
    const id = h("input", { class: "field-input", type: "text", placeholder: "Paste ID or pastebin.com URL", spellcheck: "false" });
    const idOf = () => {
      const v = id.value.trim();
      try {
        const u = new URL(/^https?:/i.test(v) ? v : `https://${v}`);
        return u.pathname.split("/").filter(Boolean).pop() || v;
      } catch {
        return v;
      }
    };
    return h("section", { class: "card stack" }, id,
      h("div", { class: "row" },
        h("button", { type: "button", class: "primary", onclick: async () => {
          try {
            const text = await api.bridge(`raw/${encodeURIComponent(idOf())}`, undefined, headers());
            clear(out);
            out.append(h("pre", { class: "result-box" }, text));
          } catch (cause) {
            showError(cause);
          }
        } }, icon("code", 15), "Fetch raw"),
        h("button", { type: "button", class: "ghost", onclick: () => importItem({ id: idOf() }) }, icon("download", 14), "Import into PasteNexus")));
  }

  function trendsPanel() {
    return h("section", { class: "card stack" }, h("p", { class: "muted" }, "The most popular pastes on pastebin.com right now."),
      h("div", { class: "row" }, h("button", { type: "button", class: "primary", onclick: async () => {
        try {
          showList(await api.bridge("trends", undefined, headers()));
        } catch (cause) {
          showError(cause);
        }
      } }, icon("trending", 15), "Load trending")));
  }

  function accountPanel() {
    const user = h("input", { class: "field-input", type: "text", placeholder: "pastebin.com username", autocomplete: "username", value: getBridge().username });
    const pass = h("input", { class: "field-input", type: "password", placeholder: "password", autocomplete: "current-password" });
    return h("section", { class: "card stack" },
      h("div", { class: "editor-options" }, user, pass),
      h("div", { class: "row" },
        h("button", { type: "button", class: "primary", onclick: async () => {
          try {
            const res = await api.bridge("login", { username: user.value, password: pass.value }, headers());
            saveBridge({ userKey: res.user_key, username: user.value });
            pass.value = "";
            status.textContent = `Signed in as ${user.value}`;
            toast("Signed in");
          } catch (cause) {
            showError(cause);
          }
        } }, icon("key", 15), "Sign in"),
        h("button", { type: "button", class: "ghost", onclick: async () => {
          try {
            showList(await api.bridge("pastes", { limit: 50 }, headers()));
          } catch (cause) {
            showError(cause);
          }
        } }, icon("list", 14), "My pastes"),
        h("button", { type: "button", class: "ghost", onclick: async () => {
          try {
            const info = await api.bridge("user", {}, headers());
            clear(out);
            out.append(h("pre", { class: "result-box" }, JSON.stringify(info, null, 2)));
          } catch (cause) {
            showError(cause);
          }
        } }, icon("user", 14), "Account info"),
        h("button", { type: "button", class: "ghost danger", onclick: () => {
          saveBridge({ userKey: "", username: "" });
          status.textContent = "Not signed in";
          toast("Signed out");
        } }, icon("x", 14), "Sign out")));
  }

  function paint() {
    clear(seg);
    for (const [name, label, iconName] of [["create", "Create", "plus"], ["fetch", "Fetch", "download"], ["trends", "Trending", "trending"], ["account", "Account", "user"]]) {
      seg.append(h("button", { type: "button", role: "tab", class: tab === name ? "active" : "", onclick: () => { tab = name; clear(out); paint(); } }, icon(iconName, 14), label));
    }
    clear(body);
    body.append(tab === "create" ? createPanel() : tab === "fetch" ? fetchPanel() : tab === "trends" ? trendsPanel() : accountPanel());
  }

  page.append(
    h("h1", null, icon("layers", 22), "pastebin.com bridge"),
    h("p", { class: "muted" }, "Create, read, list and import pastes on pastebin.com through your own server. Your developer key is sent only with these requests."),
    h("section", { class: "card stack" },
      h("label", { class: "field" }, h("span", { class: "field-label" }, icon("key", 13), "Developer key"), devKey),
      h("div", { class: "row" }, h("button", { type: "button", class: "ghost", onclick: () => {
        saveBridge({ devKey: devKey.value.trim() });
        toast("Developer key saved locally");
      } }, icon("check", 14), "Save key"), status)),
    seg, body, out);
  paint();
  setActionBar([{ label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") }]);
  return () => setActionBar(null);
}
