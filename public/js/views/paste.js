import { h, copyText, saveFile, escapeHtml } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api, ApiError } from "../lib/api.js";
import { decryptText } from "../lib/crypto.js";
import { expiryText, extensionFor, formatBytes, formatDateTime, timeAgo } from "../lib/format.js";
import { addHistory, findHistory, getSettings, removeHistory, saveSettings } from "../lib/store.js";
import { renderCode, renderMarkdown } from "../lib/render.js";
import { setActionBar } from "../components/actionbar.js";
import { toast } from "../components/toast.js";
import { navigate, currentQuery } from "../router.js";

function keyFromUrl() {
  const query = currentQuery().get("key");
  if (query) return query;
  const match = /(?:^#|&)key=([^&]+)/.exec(location.hash);
  return match ? decodeURIComponent(match[1]) : null;
}

function gate({ iconName, title, text, placeholder, button, onSubmit, error }) {
  const input = h("input", { type: "password", placeholder, autocomplete: "off", spellcheck: "false", "aria-label": placeholder });
  const submit = h("button", { type: "submit", class: "primary" }, icon("unlock", 15), button);
  const errorLine = h("p", { class: "error", hidden: !error }, icon("alert", 14), error || "");
  const form = h("form", {
    class: "unlock-form",
    onsubmit: async (event) => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) return;
      submit.disabled = true;
      await onSubmit(value);
      submit.disabled = false;
    },
  }, input, submit);
  const card = h("section", { class: "card locked-state" }, icon(iconName, 26), h("h2", null, title), h("p", { class: "muted" }, text), form, errorLine);
  setTimeout(() => input.focus(), 0);
  return card;
}

export async function pasteView(outlet, { id }) {
  const page = h("div", { class: "page paste-page" });
  outlet.append(page);
  setActionBar(null);

  const state = { meta: null, password: null, key: keyFromUrl(), cipher: null, text: null, tab: "rendered", markdown: false, wrap: getSettings().wrap, confirmed: false };

  page.append(h("p", { class: "muted" }, icon("loader", 14, "spin"), "loading…"));

  const fail = (cause) => {
    const code = cause instanceof ApiError ? cause.code : "error";
    const message = cause instanceof ApiError || cause instanceof Error ? cause.message : "Could not load this paste.";
    page.replaceChildren(h("section", { class: "card empty-state" },
      icon("search", 28), h("h1", null, code === "NOT_FOUND" ? "Paste not found" : "Something went wrong"),
      h("p", { class: "muted" }, message),
      h("a", { class: "primary", href: "/" }, icon("back", 15), "Make a new paste")));
    setActionBar(null);
  };

  try {
    state.meta = await api.meta(id);
  } catch (cause) {
    return fail(cause);
  }

  const owner = () => findHistory(id);
  const shareUrl = () => {
    const base = `${location.origin}/p/${id}`;
    return state.meta.encrypted && state.key ? `${base}#key=${encodeURIComponent(state.key)}` : base;
  };

  function header() {
    const m = state.meta;
    return h("header", { class: "paste-header" }, h("div", { class: "paste-heading" },
      h("h1", null, m.title || m.id),
      h("div", { class: "paste-meta" },
        h("span", { class: "badge" }, m.language),
        h("span", { class: "meta-item", title: formatDateTime(m.created_at) }, icon("clock", 13), timeAgo(m.created_at)),
        h("span", { class: "meta-item" }, icon("hourglass", 13), expiryText(m.expires_at)),
        h("span", { class: "meta-item" }, icon("eye", 13), `${m.views} views`),
        h("span", { class: "meta-item" }, formatBytes(m.size_bytes)),
        m.encrypted ? h("span", { class: "badge subtle" }, icon("lock", 11), "encrypted") : null,
        m.protected ? h("span", { class: "badge subtle" }, icon("key", 11), "password") : null,
        !m.encrypted && m.visibility === "public" ? h("span", { class: "badge subtle" }, icon("globe", 11), "public") : null,
        m.burn_after_read ? h("span", { class: "badge danger" }, icon("flame", 11), "burn after read") : null,
        m.forked_from ? h("a", { class: "badge subtle", href: `/p/${m.forked_from}` }, icon("fork", 11), `fork of ${m.forked_from}`) : null,
        m.source_url ? h("a", { class: "badge subtle", href: m.source_url, target: "_blank", rel: "noopener noreferrer" }, icon("link", 11), "imported") : null)));
  }

  function show(...nodes) {
    page.replaceChildren(header(), ...nodes);
  }

  async function step() {
    const m = state.meta;
    if (m.protected && state.password === null) {
      show(gate({ iconName: "key", title: "Password required", text: "This paste is password-protected.", placeholder: "password", button: "unlock", onSubmit: (v) => { state.password = v; return step(); } }));
      return setActionBar(null);
    }
    if (m.encrypted && !state.key) {
      show(gate({ iconName: "lock", title: "Encrypted paste", text: "Enter the encryption key to view this paste.", placeholder: "encryption key", button: "unlock", onSubmit: (v) => { state.key = v; return step(); } }));
      return setActionBar(null);
    }
    if (m.burn_after_read && !state.confirmed && state.cipher === null && state.text === null) {
      show(h("section", { class: "card locked-state" }, icon("flame", 26), h("h2", null, "Burn after read"),
        h("p", { class: "muted" }, "This paste self-destructs the moment it is revealed. It cannot be opened again."),
        h("button", { class: "primary", type: "button", onclick: () => { state.confirmed = true; step(); } }, icon("eye", 15), "Reveal and destroy")));
      return setActionBar(null);
    }

    if (state.cipher === null && state.text === null) {
      try {
        const full = await api.view(id, state.password);
        state.meta = full;
        state.cipher = full.content;
        if (!m.encrypted) state.text = full.content;
        if (!m.burn_after_read) state.confirmed = true;
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === "WRONG_PASSWORD") {
          state.password = null;
          show(gate({ iconName: "key", title: "Password required", text: "That password was not accepted.", placeholder: "password", button: "unlock", error: cause.message, onSubmit: (v) => { state.password = v; return step(); } }));
          return setActionBar(null);
        }
        return fail(cause);
      }
    }

    if (m.encrypted && state.text === null) {
      try {
        state.text = await decryptText(state.cipher, state.key);
      } catch (cause) {
        const previous = state.key;
        state.key = null;
        show(gate({ iconName: "lock", title: "Encrypted paste", text: `Could not decrypt with “${previous.slice(0, 4)}…”.`, placeholder: "encryption key", button: "unlock", error: cause.message, onSubmit: (v) => { state.key = v; return step(); } }));
        return setActionBar(null);
      }
    }

    state.markdown = state.meta.language === "markdown";
    paint();
  }

  function contentCard() {
    const lang = state.meta.language;
    const text = state.text;
    if (state.tab === "raw") {
      return h("section", { class: "card raw-card" }, h("pre", { class: "raw-block" }, h("code", null, text)));
    }
    if (lang === "html") {
      const frame = h("iframe", { class: "html-frame", sandbox: "", referrerpolicy: "no-referrer", title: "HTML preview" });
      frame.srcdoc = text;
      return h("section", { class: "card rendered frame-card" }, frame);
    }
    const body = h("article", { class: state.markdown ? "prose" : "" });
    body.innerHTML = state.markdown ? renderMarkdown(text) : renderCode(text, lang, state.wrap);
    return h("section", { class: `card rendered${state.markdown ? "" : " code-card"}` }, body);
  }

  function toolbar() {
    const tab = (name, label, iconName) => h("button", {
      type: "button",
      role: "tab",
      "aria-selected": String(state.tab === name),
      class: state.tab === name ? "active" : "",
      onclick: () => { state.tab = name; paint(); },
    }, icon(iconName, 13), label);

    const lang = state.meta.language;
    const toggles = [];
    if (state.tab === "rendered" && lang !== "html" && lang !== "markdown") {
      toggles.push(h("label", { class: "switch" }, h("input", { type: "checkbox", checked: state.markdown, onchange: (e) => { state.markdown = e.target.checked; paint(); } }), h("span", null, "markdown")));
    }
    if (state.tab === "rendered" && !state.markdown && lang !== "html") {
      toggles.push(h("label", { class: "switch" }, h("input", { type: "checkbox", checked: state.wrap, onchange: (e) => { state.wrap = e.target.checked; saveSettings({ wrap: state.wrap }); paint(); } }), h("span", null, "wrap")));
    }
    return h("div", { class: "paste-toolbar" },
      h("div", { class: "tabs", role: "tablist" }, tab("rendered", "rendered", "paintbrush"), tab("raw", "raw", "code")),
      h("div", { class: "toolbar-actions" }, ...toggles));
  }

  function actions() {
    const m = state.meta;
    const own = owner();
    const list = [
      { label: "Copy", icon: "copy", title: "Copy contents", onClick: async () => toast((await copyText(state.text)) ? "Copied to clipboard" : "Copy failed", undefined) },
      { label: "Link", icon: "link", title: "Copy share link", onClick: async () => toast((await copyText(shareUrl())) ? "Link copied" : "Copy failed") },
    ];
    if (!m.encrypted && !m.protected) list.push({ label: "Raw", icon: "code", href: `/raw/${id}`, external: true, title: "Open raw text" });
    list.push({ label: "Download", icon: "download", onClick: () => saveFile(`${(m.title || m.id).replace(/[^\w.\- ]+/g, "_")}.${extensionFor(m.language)}`, state.text) });
    list.push("sep", { label: "Fork", icon: "fork", onClick: fork });
    if (own && own.delete_token) {
      list.push({ label: "Edit", icon: "edit", onClick: () => navigate(`/edit/${id}`) });
      list.push({ label: "History", icon: "history", onClick: showRevisions });
      list.push("sep", { label: "Delete", icon: "trash", danger: true, onClick: remove });
    }
    return list;
  }

  function paint() {
    const notices = [];
    if (state.meta.burn_after_read) {
      notices.push(h("p", { class: "notice" }, icon("flame", 14), "This paste was destroyed when you revealed it. Copy or download it now; reloading will not bring it back."));
    }
    show(...notices, toolbar(), contentCard());
    setActionBar(actions());
  }

  async function fork() {
    try {
      const paste = await api.fork(id, { password: state.password || undefined });
      addHistory({ id: paste.id, title: paste.title, language: paste.language, encrypted: paste.encrypted, protected: paste.protected, visibility: paste.visibility, delete_token: paste.delete_token, created_at: paste.created_at, expires_at: paste.expires_at });
      toast("Forked. You own the copy.");
      navigate(`/p/${paste.id}${state.meta.encrypted && state.key ? `#key=${encodeURIComponent(state.key)}` : ""}`);
    } catch (cause) {
      toast(cause.message, "error");
    }
  }

  async function remove() {
    if (!window.confirm("Delete this paste permanently?")) return;
    try {
      await api.remove(id, owner().delete_token);
      removeHistory(id);
      toast("Paste deleted");
      navigate("/");
    } catch (cause) {
      toast(cause.message, "error");
    }
  }

  async function showRevisions() {
    const token = owner().delete_token;
    let revisions;
    try {
      revisions = await api.revisions(id, token);
    } catch (cause) {
      return toast(cause.message, "error");
    }
    const preview = h("pre", { class: "result-box", hidden: true });
    const list = revisions.length
      ? h("ul", { class: "mine-list" }, revisions.map((r) => h("li", null,
        h("div", { class: "grow" }, h("strong", null, `Revision ${r.revision}`), h("div", { class: "muted small" }, `${formatDateTime(r.created_at)} · ${formatBytes(r.size_bytes)} · ${r.language}`)),
        h("div", { class: "mine-actions" },
          h("button", { type: "button", class: "mini", onclick: async () => {
            try {
              const rev = await api.revision(id, r.revision, token);
              preview.hidden = false;
              preview.textContent = state.meta.encrypted ? await decryptText(rev.content, state.key) : rev.content;
            } catch (cause) {
              toast(cause.message, "error");
            }
          } }, icon("eye", 13), "view"),
          h("button", { type: "button", class: "mini", onclick: async () => {
            try {
              const rev = await api.revision(id, r.revision, token);
              await api.update(id, token, { content: rev.content, title: rev.title || "", language: rev.language });
              overlay.remove();
              toast("Revision restored");
              state.cipher = null;
              state.text = null;
              state.confirmed = false;
              state.meta = await api.meta(id);
              step();
            } catch (cause) {
              toast(cause.message, "error");
            }
          } }, icon("refresh", 13), "restore")))))
      : h("p", { class: "muted" }, "No earlier revisions yet. Every edit saves the previous version here.");
    const overlay = h("div", { class: "overlay", onclick: (event) => event.target === overlay && overlay.remove() },
      h("div", { class: "modal", role: "dialog", "aria-label": "Revision history" },
        h("h2", null, icon("history", 18), "Revision history"), list, preview,
        h("div", { class: "row" }, h("button", { type: "button", class: "ghost", onclick: () => overlay.remove() }, "Close"))));
    document.body.append(overlay);
  }

  await step();

  return () => setActionBar(null);
}
