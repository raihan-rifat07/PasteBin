import { h, clear, copyText, saveFile } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api } from "../lib/api.js";
import { formatBytes, formatDateTime, expiryText } from "../lib/format.js";
import { clearHistory, getHistory, getSettings, removeHistory, replaceHistory, saveSettings } from "../lib/store.js";
import { currentTheme, setTheme } from "../lib/theme.js";
import { dropdown } from "../components/dropdown.js";
import { setActionBar } from "../components/actionbar.js";
import { toast } from "../components/toast.js";
import { navigate } from "../router.js";

export async function accountView(outlet) {
  const page = h("div", { class: "page account" });
  outlet.append(page);

  let tab = location.hash === "#settings" ? "settings" : "mine";
  const body = h("div", { class: "stack" });
  const seg = h("div", { class: "seg", role: "tablist" });

  function paintTabs() {
    clear(seg);
    for (const [name, label, iconName] of [["mine", "My pastes", "list"], ["settings", "Settings", "sliders"], ["stats", "Server stats", "bars"]]) {
      seg.append(h("button", {
        type: "button",
        role: "tab",
        class: tab === name ? "active" : "",
        onclick: () => {
          tab = name;
          paint();
        },
      }, icon(iconName, 14), label));
    }
  }

  function minePanel() {
    const entries = getHistory();
    const card = h("section", { class: "card" });
    if (!entries.length) {
      card.append(h("p", { class: "muted empty" }, icon("clipboard", 14), "Pastes you create in this browser show up here with their delete token."));
      return card;
    }
    card.append(h("ul", { class: "mine-list" }, entries.map((e) => h("li", null,
      h("div", { class: "grow" },
        h("a", { href: `/p/${e.id}`, class: "paste-title" }, e.title || e.id),
        h("div", { class: "paste-meta" },
          h("span", { class: "badge" }, e.language || "text"),
          e.encrypted ? h("span", { class: "badge subtle" }, icon("lock", 11), "encrypted") : null,
          e.protected ? h("span", { class: "badge subtle" }, icon("key", 11), "password") : null,
          h("span", { class: "muted small" }, formatDateTime(e.created_at)),
          h("span", { class: "muted small" }, expiryText(e.expires_at)))),
      h("div", { class: "mine-actions" },
        h("button", { type: "button", class: "mini", onclick: async () => toast((await copyText(`${location.origin}/p/${e.id}`)) ? "Link copied" : "Copy failed") }, icon("link", 13), "link"),
        h("button", { type: "button", class: "mini", onclick: async () => toast((await copyText(e.delete_token)) ? "Delete token copied" : "Copy failed") }, icon("key", 13), "token"),
        h("button", { type: "button", class: "mini", onclick: () => navigate(`/edit/${e.id}`) }, icon("edit", 13), "edit"),
        h("button", { type: "button", class: "mini danger", onclick: async () => {
          if (!window.confirm("Delete this paste from the server?")) return;
          try {
            await api.remove(e.id, e.delete_token);
          } catch (cause) {
            if (cause.code !== "NOT_FOUND") return toast(cause.message, "error");
          }
          removeHistory(e.id);
          toast("Deleted");
          paint();
        } }, icon("trash", 13), "delete"))))));
    return card;
  }

  function settingsPanel() {
    const s = getSettings();
    const apiKey = h("input", { class: "field-input", type: "password", placeholder: "optional", autocomplete: "off", spellcheck: "false", value: s.apiKey });
    const lang = dropdown({ options: [{ value: "auto", label: "Auto-detect" }, { value: "markdown", label: "Markdown" }], value: s.language, iconName: "code", searchable: true, onChange: (v) => saveSettings({ language: v }) });
    api.languages().then((r) => lang.setOptions([{ value: "auto", label: "Auto-detect" }, ...r.languages.map((l) => ({ value: l.id, label: l.label }))])).catch(() => {});
    const expire = dropdown({ options: [{ value: s.expire, label: s.expire }], value: s.expire, iconName: "hourglass", onChange: (v) => saveSettings({ expire: v }) });
    api.expiry().then((r) => expire.setOptions(r.presets)).catch(() => {});
    const visibility = dropdown({
      options: [{ value: "unlisted", label: "Unlisted" }, { value: "public", label: "Public" }, { value: "encrypted", label: "Encrypted" }],
      value: s.visibility,
      iconName: "globe",
      onChange: (v) => saveSettings({ visibility: v }),
    });
    const theme = dropdown({
      options: [{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }],
      value: currentTheme(),
      iconName: "sun",
      onChange: (v) => setTheme(v),
    });
    const burn = h("input", { type: "checkbox", checked: s.burn, onchange: (e) => saveSettings({ burn: e.target.checked }) });
    const field = (label, iconName, control) => h("label", { class: "field" }, h("span", { class: "field-label" }, icon(iconName, 13), label), control);

    const importInput = h("input", { type: "file", accept: "application/json", hidden: true, onchange: async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const list = JSON.parse(await file.text());
        if (!Array.isArray(list)) throw new Error("not a list");
        const merged = new Map(getHistory().map((x) => [x.id, x]));
        for (const item of list) if (item && item.id) merged.set(item.id, item);
        replaceHistory([...merged.values()]);
        toast("History imported");
        paint();
      } catch {
        toast("That file is not a valid history export", "error");
      }
    } });

    return h("section", { class: "card stack" },
      h("div", { class: "editor-options" },
        field("API key", "key", apiKey),
        field("Default language", "code", lang.root),
        field("Default expiry", "hourglass", expire.root),
        field("Default visibility", "globe", visibility.root),
        field("Theme", "sun", theme.root),
        h("label", { class: "switch" }, burn, h("span", null, "Burn after read by default"))),
      h("div", { class: "row" },
        h("button", { type: "button", class: "primary", onclick: () => {
          saveSettings({ apiKey: apiKey.value.trim() });
          toast("Settings saved");
        } }, icon("check", 15), "Save API key"),
        h("button", { type: "button", class: "ghost", onclick: () => saveFile("pastenexus-history.json", JSON.stringify(getHistory(), null, 2)) }, icon("download", 14), "export history"),
        h("button", { type: "button", class: "ghost", onclick: () => importInput.click() }, icon("upload", 14), "import history"),
        h("button", { type: "button", class: "ghost danger", onclick: () => {
          if (!window.confirm("Forget all locally stored pastes and delete tokens?")) return;
          clearHistory();
          toast("Local history cleared");
        } }, icon("trash", 14), "clear history"),
        importInput),
      h("p", { class: "muted small" }, "Settings, delete tokens and history live only in this browser's local storage."));
  }

  function statsPanel() {
    const wrap = h("div", { class: "stack" }, h("p", { class: "muted" }, icon("loader", 14, "spin"), "loading…"));
    api.status().then((s) => {
      const tile = (value, label) => h("div", { class: "stat" }, h("b", null, value), h("span", null, label));
      wrap.replaceChildren(
        h("div", { class: "grid-2" },
          tile(String(s.total_pastes), "pastes stored"), tile(formatBytes(s.total_bytes), "storage used"), tile(String(s.total_views), "total views"),
          tile(String(s.public_pastes), "public"), tile(String(s.encrypted_pastes), "end-to-end encrypted"), tile(String(s.protected_pastes), "password protected")),
        h("section", { class: "card" }, h("h2", { class: "section-title" }, icon("code", 16), "Top languages"),
          s.top_languages.length
            ? h("div", { class: "chips", style: { justifyContent: "flex-start" } }, s.top_languages.map((l) => h("span", { class: "chip" }, `${l.language} · ${l.count}`)))
            : h("p", { class: "muted" }, "No pastes yet.")),
        h("p", { class: "muted small" }, `Server v${s.version} · API key ${s.create_requires_api_key ? "required to create" : "optional"} · pastebin.com bridge ${s.pastebin_bridge ? "configured" : "needs a dev key"}`));
    }).catch(() => wrap.replaceChildren(h("p", { class: "error" }, icon("alert", 14), "Could not load stats.")));
    return wrap;
  }

  function paint() {
    paintTabs();
    clear(body);
    body.append(tab === "mine" ? minePanel() : tab === "settings" ? settingsPanel() : statsPanel());
  }

  page.append(h("h1", null, icon("user", 22), "My pastes"), seg, body);
  paint();
  setActionBar([{ label: "New paste", icon: "plus", primary: true, onClick: () => navigate("/") }]);
  return () => setActionBar(null);
}
