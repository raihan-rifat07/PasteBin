import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api, ApiError } from "../lib/api.js";
import { decryptText, encryptText } from "../lib/crypto.js";
import { findHistory } from "../lib/store.js";
import { createEditor } from "../components/editor.js";
import { setActionBar, setBusy } from "../components/actionbar.js";
import { toast } from "../components/toast.js";
import { navigate } from "../router.js";

function emptyState(title, message) {
  return h("section", { class: "card empty-state" }, icon("alert", 28), h("h1", null, title), h("p", { class: "muted" }, message),
    h("a", { class: "primary", href: "/account" }, icon("back", 15), "My pastes"));
}

export async function editView(outlet, { id }) {
  const page = h("div", { class: "page" });
  outlet.append(page);

  const entry = findHistory(id);
  if (!entry || !entry.delete_token) {
    page.append(emptyState("Cannot edit this paste", "Only the browser that created a paste holds its edit token. Open it from My pastes on that device."));
    setActionBar(null);
    return;
  }

  page.append(h("p", { class: "muted" }, icon("loader", 14, "spin"), "loading…"));

  let password = null;
  let key = null;
  let paste;
  try {
    const meta = await api.meta(id);
    if (meta.protected) {
      password = window.prompt("This paste is password-protected. Enter its password:");
      if (!password) return navigate(`/p/${id}`, true);
    }
    if (meta.encrypted) {
      key = window.prompt("This paste is encrypted. Enter its encryption key:");
      if (!key) return navigate(`/p/${id}`, true);
    }
    paste = await api.view(id, password);
    if (meta.encrypted) paste.content = await decryptText(paste.content, key);
  } catch (cause) {
    page.replaceChildren(emptyState("Cannot load paste", cause instanceof ApiError || cause instanceof Error ? cause.message : "Unknown error."));
    setActionBar(null);
    return;
  }

  page.replaceChildren(h("h1", null, icon("edit", 22), `Editing ${paste.title || paste.id}`));

  let refs = {};
  const editor = createEditor({
    mode: "edit",
    initial: { title: paste.title, content: paste.content, language: paste.language, encrypted: paste.encrypted, key },
    onChange: (s) => {
      if (!refs.save) return;
      refs.save.disabled = !s.canSubmit;
      setBusy(refs.save, s.submitting, "check", s.submitting ? "Saving…" : "Save changes");
      if (s.submitting) refs.save.disabled = true;
    },
    onSubmit: async (v) => {
      const body = { content: v.content, title: v.title || "", language: v.language };
      await api.update(id, entry.delete_token, body);
      toast("Changes saved.");
      navigate(`/p/${id}${key ? `#key=${encodeURIComponent(key)}` : ""}`);
    },
  });

  page.append(editor.root);
  refs = setActionBar([
    { id: "save", label: "Save changes", icon: "check", primary: true, onClick: () => editor.submit() },
    "sep",
    { label: "Cancel", icon: "x", onClick: () => navigate(`/p/${id}${key ? `#key=${encodeURIComponent(key)}` : ""}`) },
  ]);
  editor.focus();
}
