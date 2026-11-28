import { h } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api, ApiError } from "../lib/api.js";
import { encryptText, generateKey } from "../lib/crypto.js";
import { countLines, formatBytes } from "../lib/format.js";
import { getSettings } from "../lib/store.js";
import { dropdown } from "./dropdown.js";

const FALLBACK_EXPIRY = [
  { value: "10m", label: "10 minutes" }, { value: "1h", label: "1 hour" }, { value: "1d", label: "1 day" },
  { value: "1w", label: "1 week" }, { value: "2w", label: "2 weeks" }, { value: "1m", label: "1 month" },
  { value: "6m", label: "6 months" }, { value: "1y", label: "1 year" }, { value: "never", label: "Never" },
];

const VISIBILITY = [
  { value: "unlisted", label: "Unlisted", hint: "link only" },
  { value: "public", label: "Public", hint: "listed" },
  { value: "encrypted", label: "Encrypted", hint: "E2E" },
];

const ENVELOPE_OVERHEAD = 140;

export function createEditor({ mode, initial, onSubmit, onChange }) {
  const settings = getSettings();
  const edit = mode === "edit";
  const state = {
    submitting: false,
    error: null,
    maxBytes: 1048576,
    detected: null,
    status: null,
  };
  const data = initial || {};

  const title = h("input", { class: "title-input", type: "text", placeholder: "Untitled paste", maxlength: "200", "aria-label": "Paste title", value: data.title || "" });
  const textarea = h("textarea", {
    class: "editor-textarea",
    spellcheck: "false",
    placeholder: "Paste or type anything… pick a language for highlighting or leave it on auto-detect. Drop a file to load it. Ctrl/Cmd + Enter to paste.",
  });
  textarea.value = data.content || "";

  const fileInput = h("input", { type: "file", hidden: true });
  const dropOverlay = h("div", { class: "drop-overlay", hidden: true }, icon("upload", 20), "drop file to load");
  const body = h("div", { class: "editor-body" }, textarea, dropOverlay);

  const language = dropdown({
    options: [{ value: "auto", label: "Auto-detect" }, { value: "markdown", label: "Markdown" }],
    value: data.language || settings.language,
    iconName: "code",
    searchable: true,
    onChange: () => refresh(),
  });
  const expires = dropdown({ options: FALLBACK_EXPIRY, value: data.expire || settings.expire, iconName: "hourglass" });
  const visibility = dropdown({ options: VISIBILITY, value: settings.visibility, iconName: "globe", onChange: () => refresh() });
  const password = h("input", { class: "field-input", type: "password", placeholder: "optional", autocomplete: "new-password", spellcheck: "false" });
  const slug = h("input", { class: "field-input", type: "text", placeholder: "optional, e.g. my-notes", maxlength: "40", spellcheck: "false", autocapitalize: "off" });
  const burn = h("input", { type: "checkbox", checked: settings.burn });
  const keyInput = h("input", { class: "key-input", type: "text", placeholder: "encryption key (8+ characters)", autocomplete: "off", spellcheck: "false", value: data.key || "" });
  const keyInLink = h("input", { type: "checkbox", checked: true });
  const detectedHint = h("span", { class: "muted small" });

  const field = (label, iconName, control, extra) => h("label", { class: "field" },
    h("span", { class: "field-label" }, icon(iconName, 13), label), control, extra);

  const encryptionPanel = h("div", { class: "encryption-panel", hidden: true },
    h("div", { class: "encryption-heading" }, icon("lock", 14), h("span", null, "End-to-end encrypted in your browser. The key never reaches the server.")),
    h("div", { class: "row" }, keyInput, h("button", { type: "button", class: "ghost", onclick: () => { keyInput.value = generateKey(); refresh(); } }, icon("refresh", 14), "generate")),
    h("label", { class: "switch" }, keyInLink, h("span", null, "include the key in the share link (#key=…)")),
    h("p", { class: "muted small" }, "The paste body is encrypted; title, language, size and expiry stay visible so the link can prompt for the key."));

  const usageFill = h("div", { class: "usage-fill" });
  const usageText = h("span");
  const usage = h("div", { class: "usage" }, h("div", { class: "usage-bar" }, usageFill), usageText);
  const errorLine = h("p", { class: "error", hidden: true });

  const optionNodes = edit
    ? [field("Language", "code", language.root, detectedHint)]
    : [
      field("Language", "code", language.root, detectedHint),
      field("Expires", "hourglass", expires.root),
      field("Visibility", "globe", visibility.root),
      field("Password", "key", password),
      field("Custom slug", "link", slug),
      h("label", { class: "switch" }, burn, h("span", null, "Burn after read")),
    ];

  const root = h("section", { class: "editor card" },
    h("div", { class: "editor-toolbar" },
      icon("tag", 15, "field-icon"), title,
      h("div", { class: "editor-actions" },
        h("button", { type: "button", class: "ghost", onclick: () => fileInput.click() }, icon("upload", 14), "upload"),
        h("button", { type: "button", class: "ghost", onclick: () => clearAll() }, icon("eraser", 14), "clear")),
      fileInput),
    body,
    h("div", { class: "editor-options" }, ...optionNodes),
    encryptionPanel,
    h("div", { class: "editor-footer" }, usage),
    errorLine);

  const isEncrypted = () => edit ? !!data.encrypted : visibility.value === "encrypted";
  const plainBytes = () => new TextEncoder().encode(textarea.value).byteLength;
  const byteSize = () => isEncrypted() ? Math.ceil(plainBytes() * (4 / 3)) + ENVELOPE_OVERHEAD : plainBytes();
  const keyMissing = () => isEncrypted() && keyInput.value.trim().length < 8;
  const tooLarge = () => byteSize() > state.maxBytes;

  function canSubmit() {
    return textarea.value.length > 0 && !tooLarge() && !keyMissing() && !state.submitting;
  }

  function refresh() {
    encryptionPanel.hidden = !isEncrypted() || (edit && !!data.encrypted);
    if (edit && data.encrypted) encryptionPanel.hidden = true;
    const size = byteSize();
    usageFill.style.width = `${Math.min(100, (size / state.maxBytes) * 100)}%`;
    usage.classList.toggle("over", tooLarge());
    usageText.textContent = `${formatBytes(size)} / ${formatBytes(state.maxBytes)}${textarea.value ? ` · ${countLines(textarea.value)} lines` : ""}${isEncrypted() ? " · encrypted" : ""}`;
    detectedHint.textContent = language.value === "auto" && state.detected ? `detected: ${state.detected}` : "";
    if (state.error) {
      errorLine.hidden = false;
      errorLine.replaceChildren(icon("alert", 14), state.error);
    } else if (keyMissing() && textarea.value) {
      errorLine.hidden = false;
      errorLine.replaceChildren(icon("key", 14), "Set an encryption key of at least 8 characters.");
    } else if (tooLarge()) {
      errorLine.hidden = false;
      errorLine.replaceChildren(icon("alert", 14), "Too large. Reduce the paste or add an API key in settings.");
    } else {
      errorLine.hidden = true;
    }
    if (onChange) onChange({ canSubmit: canSubmit(), submitting: state.submitting });
  }

  let detectTimer = null;
  function scheduleDetect() {
    clearTimeout(detectTimer);
    if (language.value !== "auto" || isEncrypted() || textarea.value.trim().length < 12) {
      state.detected = null;
      return;
    }
    detectTimer = setTimeout(async () => {
      try {
        const result = await api.detect(textarea.value.slice(0, 20000));
        state.detected = result.language;
        refresh();
      } catch {
        state.detected = null;
      }
    }, 600);
  }

  async function submit() {
    if (!canSubmit()) return;
    state.submitting = true;
    state.error = null;
    refresh();
    try {
      const key = isEncrypted() ? (edit ? data.key : keyInput.value.trim()) : null;
      const content = key ? await encryptText(textarea.value, key) : textarea.value;
      if (new TextEncoder().encode(content).byteLength > state.maxBytes) {
        state.error = `The encrypted payload exceeds the ${formatBytes(state.maxBytes)} limit.`;
        return;
      }
      await onSubmit({
        content,
        key,
        includeKey: keyInLink.checked,
        title: title.value.trim() || undefined,
        language: language.value,
        expire: expires.value,
        visibility: visibility.value,
        password: password.value || undefined,
        slug: slug.value.trim() || undefined,
        burn_after_read: burn.checked,
      });
    } catch (cause) {
      state.error = cause instanceof ApiError ? cause.message : cause?.message || "Could not save the paste.";
    } finally {
      state.submitting = false;
      refresh();
    }
  }

  async function loadFile(file) {
    if (file.size > state.maxBytes) {
      state.error = `${file.name} is ${formatBytes(file.size)}, over the ${formatBytes(state.maxBytes)} limit.`;
      refresh();
      return;
    }
    textarea.value = await file.text();
    if (!title.value) title.value = file.name;
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "";
    state.error = null;
    if (ext && language.value === "auto") state.detected = null;
    scheduleDetect();
    refresh();
  }

  function clearAll() {
    textarea.value = "";
    title.value = "";
    state.error = null;
    state.detected = null;
    refresh();
    textarea.focus();
  }

  textarea.addEventListener("input", () => {
    scheduleDetect();
    refresh();
  });
  textarea.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      submit();
    }
    if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const { selectionStart: s, selectionEnd: e } = textarea;
      textarea.setRangeText("  ", s, e, "end");
      refresh();
    }
  });
  keyInput.addEventListener("input", refresh);
  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (file) loadFile(file);
    fileInput.value = "";
  });
  body.addEventListener("dragover", (event) => {
    event.preventDefault();
    body.classList.add("dragging");
    dropOverlay.hidden = false;
  });
  body.addEventListener("dragleave", () => {
    body.classList.remove("dragging");
    dropOverlay.hidden = true;
  });
  body.addEventListener("drop", (event) => {
    event.preventDefault();
    body.classList.remove("dragging");
    dropOverlay.hidden = true;
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) loadFile(file);
  });

  api.languages().then((result) => {
    language.setOptions([{ value: "auto", label: "Auto-detect" }, ...result.languages.map((l) => ({ value: l.id, label: l.label }))]);
  }).catch(() => {});
  api.expiry().then((result) => {
    expires.setOptions(result.presets);
    if (!result.presets.some((p) => p.value === expires.value)) expires.set(result.default);
  }).catch(() => {});
  api.status().then((status) => {
    state.status = status;
    state.maxBytes = getSettings().apiKey ? status.limits.max_bytes_with_key : status.limits.max_bytes;
    refresh();
  }).catch(() => {});

  refresh();

  return {
    root,
    submit,
    clearAll,
    pickFile: () => fileInput.click(),
    focus: () => textarea.focus(),
    canSubmit,
  };
}
