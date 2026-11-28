import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api } from "../lib/api.js";
import { formatBytes } from "../lib/format.js";
import { addHistory } from "../lib/store.js";
import { copyText } from "../lib/dom.js";
import { createEditor } from "../components/editor.js";
import { setActionBar, setBusy } from "../components/actionbar.js";
import { pasteList } from "../components/pastelist.js";
import { toast } from "../components/toast.js";
import { navigate } from "../router.js";

export async function homeView(outlet) {
  const page = h("div", { class: "page home" });
  outlet.append(page);

  let refs = {};
  const editor = createEditor({
    mode: "create",
    onChange: (s) => {
      if (refs.paste) refs.paste.disabled = !s.canSubmit;
      if (refs.paste) setBusy(refs.paste, s.submitting, "clipboard", s.submitting ? "Pasting…" : "Paste");
      if (refs.paste && s.submitting) refs.paste.disabled = true;
    },
    onSubmit: async (v) => {
      const paste = await api.create({
        content: v.content,
        title: v.title,
        language: v.language,
        visibility: v.visibility,
        password: v.password,
        burn_after_read: v.burn_after_read,
        expire: v.expire,
        slug: v.slug,
      });
      addHistory({
        id: paste.id,
        title: paste.title,
        language: paste.language,
        encrypted: paste.encrypted,
        protected: paste.protected,
        visibility: paste.visibility,
        delete_token: paste.delete_token,
        created_at: paste.created_at,
        expires_at: paste.expires_at,
      });
      const hash = v.key && v.includeKey ? `#key=${encodeURIComponent(v.key)}` : "";
      const link = `${location.origin}/p/${paste.id}${hash}`;
      await copyText(link);
      toast("Paste created. Link copied.");
      navigate(`/p/${paste.id}${hash}`);
    },
  });

  const recent = h("section", { class: "recent" });
  const hero = h("section", { class: "hero" },
    h("h1", null, icon("zap", 26), h("span", { class: "grad" }, "PasteNexus")),
    h("p", null, "Fast, private pastes with end-to-end encryption, burn-after-read and a full API + CLI."),
    h("div", { class: "chips" },
      h("span", { class: "chip" }, icon("lock", 12), "E2E encryption"),
      h("span", { class: "chip" }, icon("flame", 12), "Burn after read"),
      h("span", { class: "chip" }, icon("history", 12), "Revisions"),
      h("span", { class: "chip" }, icon("fork", 12), "Fork & edit"),
      h("span", { class: "chip" }, icon("terminal", 12), "CLI"),
      h("span", { class: "chip" }, icon("layers", 12), "pastebin.com bridge")));

  page.append(hero, editor.root, recent);

  refs = setActionBar([
    { id: "paste", label: "Paste", icon: "clipboard", primary: true, title: "Paste (Ctrl/Cmd+Enter)", onClick: () => editor.submit(), disabled: true },
    "sep",
    { label: "Upload", icon: "upload", onClick: () => editor.pickFile() },
    { label: "Clear", icon: "eraser", onClick: () => editor.clearAll() },
    "sep",
    { label: "Explore", icon: "compass", onClick: () => navigate("/explore") },
  ]);

  Promise.all([api.list({ limit: 8 }), api.status()]).then(([list, status]) => {
    recent.append(
      h("header", { class: "section-header" },
        h("h2", { class: "section-title" }, icon("history", 16), "Recent public pastes"),
        h("span", { class: "muted section-title" }, icon("bars", 14), `${status.total_pastes} pastes · ${formatBytes(status.total_bytes)} stored`)));
    if (!list.items.length) {
      recent.append(h("p", { class: "muted empty" }, icon("zap", 14), "Nothing public yet. Pick Public visibility to list a paste here."));
    } else {
      recent.append(pasteList(list.items));
      recent.append(h("div", { class: "pager" }, h("a", { class: "mini", href: "/explore" }, "Browse all", icon("compass", 13))));
    }
  }).catch(() => {});

  editor.focus();
}
