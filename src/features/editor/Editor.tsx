import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { Dropdown, type DropdownOption } from "@/components/ui/Dropdown";
import { Icon } from "@/components/ui/Icon";
import { ApiError, api } from "@/services/api";
import { bytesToBase64, encryptAttachment, encryptText } from "@/lib/crypto";
import { countLines, formatBytes } from "@/lib/format";
import { getSettings } from "@/lib/store";
import type { AttachmentInput, Visibility } from "@/types";
import { AttachmentField } from "./AttachmentField";
import { EncryptionPanel } from "./EncryptionPanel";

const FALLBACK_EXPIRY: DropdownOption[] = [
  { value: "5m", label: "5 minutes" }, { value: "10m", label: "10 minutes" }, { value: "1h", label: "1 hour" },
  { value: "1d", label: "1 day" }, { value: "1w", label: "1 week" }, { value: "2w", label: "2 weeks" },
  { value: "1m", label: "1 month" }, { value: "6m", label: "6 months" }, { value: "1y", label: "1 year" },
  { value: "never", label: "Never" },
];

const VISIBILITY: DropdownOption[] = [
  { value: "unlisted", label: "Unlisted", hint: "link only" },
  { value: "public", label: "Public", hint: "listed" },
  { value: "encrypted", label: "Encrypted", hint: "E2E" },
];

const ENVELOPE_OVERHEAD = 140;

export interface EditorValues {
  content: string;
  key: string | null;
  includeKey: boolean;
  title?: string;
  language: string;
  expire: string;
  visibility: Visibility;
  password?: string;
  slug?: string;
  burn_after_read: boolean;
  discussion: boolean;
  attachment?: AttachmentInput;
}

export interface EditorInitial {
  title?: string | null;
  content?: string;
  language?: string;
  encrypted?: boolean;
  key?: string | null;
}

export interface EditorHandle {
  submit: () => void;
  clearAll: () => void;
  pickFile: () => void;
  focus: () => void;
}

interface EditorProps {
  mode: "create" | "edit";
  initial?: EditorInitial;
  onSubmit: (values: EditorValues) => Promise<void>;
  onChange?: (state: { canSubmit: boolean; submitting: boolean }) => void;
}

function Field({ label, iconName, extra, children }: { label: string; iconName: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">
        <Icon name={iconName} size={13} />
        {label}
      </span>
      {children}
      {extra}
    </label>
  );
}

export const Editor = forwardRef<EditorHandle, EditorProps>(function Editor({ mode, initial, onSubmit, onChange }, ref) {
  const settings = getSettings();
  const edit = mode === "edit";
  const data = initial || {};

  const [title, setTitle] = useState(data.title || "");
  const [content, setContent] = useState(data.content || "");
  const [language, setLanguage] = useState(data.language || settings.language);
  const [languageOptions, setLanguageOptions] = useState<DropdownOption[]>([
    { value: "auto", label: "Auto-detect" },
    { value: "markdown", label: "Markdown" },
  ]);
  const [expire, setExpire] = useState(settings.expire);
  const [expiryOptions, setExpiryOptions] = useState<DropdownOption[]>(FALLBACK_EXPIRY);
  const [visibility, setVisibility] = useState<Visibility>(settings.visibility);
  const [password, setPassword] = useState("");
  const [slug, setSlug] = useState("");
  const [burn, setBurn] = useState(settings.burn);
  const [discussion, setDiscussion] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [keyValue, setKeyValue] = useState(data.key || "");
  const [keyInLink, setKeyInLink] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [maxBytes, setMaxBytes] = useState(1048576);
  const [detected, setDetected] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const detectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isEncrypted = edit ? !!data.encrypted : visibility === "encrypted";
  const plainBytes = new TextEncoder().encode(content).byteLength;
  const byteSize = isEncrypted ? Math.ceil(plainBytes * (4 / 3)) + ENVELOPE_OVERHEAD : plainBytes;
  const keyMissing = isEncrypted && !edit && keyValue.trim().length < 8;
  const tooLarge = byteSize > maxBytes;
  const canSubmit = content.length > 0 && !tooLarge && !keyMissing && !submitting;

  useEffect(() => {
    onChange?.({ canSubmit, submitting });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSubmit, submitting]);

  useEffect(() => {
    api.languages()
      .then((result) => setLanguageOptions([{ value: "auto", label: "Auto-detect" }, ...result.languages.map((l) => ({ value: l.id, label: l.label }))]))
      .catch(() => {});
    api.expiry()
      .then((result) => {
        setExpiryOptions(result.presets);
        setExpire((current) => (result.presets.some((p) => p.value === current) ? current : result.default));
      })
      .catch(() => {});
    api.status()
      .then((status) => setMaxBytes(getSettings().apiKey ? status.limits.max_bytes_with_key : status.limits.max_bytes))
      .catch(() => {});
  }, []);

  const scheduleDetect = (text: string) => {
    if (detectTimer.current) clearTimeout(detectTimer.current);
    if (language !== "auto" || isEncrypted || text.trim().length < 12) {
      setDetected(null);
      return;
    }
    detectTimer.current = setTimeout(async () => {
      try {
        const result = await api.detect(text.slice(0, 20000));
        setDetected(result.language);
      } catch {
        setDetected(null);
      }
    }, 600);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const key = isEncrypted ? (edit ? data.key || null : keyValue.trim()) : null;
      const body = key ? await encryptText(content, key) : content;
      if (new TextEncoder().encode(body).byteLength > maxBytes) {
        setError(`The encrypted payload exceeds the ${formatBytes(maxBytes)} limit.`);
        return;
      }
      let attachmentInput: AttachmentInput | undefined;
      if (!edit && attachment) {
        if (key) {
          const envelope = await encryptAttachment(attachment, key);
          attachmentInput = { filename: null, mime: null, data: bytesToBase64(new TextEncoder().encode(envelope)) };
        } else {
          attachmentInput = {
            filename: attachment.name,
            mime: attachment.type || "application/octet-stream",
            data: bytesToBase64(new Uint8Array(await attachment.arrayBuffer())),
          };
        }
      }
      await onSubmit({
        content: body,
        key,
        includeKey: keyInLink,
        title: title.trim() || undefined,
        language,
        expire,
        visibility,
        password: password || undefined,
        slug: slug.trim() || undefined,
        burn_after_read: burn,
        discussion: discussion && !burn,
        attachment: attachmentInput,
      });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : "Could not save the paste.");
    } finally {
      setSubmitting(false);
    }
  };

  const loadFile = async (file: File) => {
    if (file.size > maxBytes) {
      setError(`${file.name} is ${formatBytes(file.size)}, over the ${formatBytes(maxBytes)} limit.`);
      return;
    }
    const text = await file.text();
    setContent(text);
    if (!title) setTitle(file.name);
    setError(null);
    scheduleDetect(text);
  };

  const clearAll = () => {
    setContent("");
    setTitle("");
    setAttachment(null);
    setError(null);
    setDetected(null);
    textareaRef.current?.focus();
  };

  useImperativeHandle(ref, () => ({
    submit: () => void submit(),
    clearAll,
    pickFile: () => fileInputRef.current?.click(),
    focus: () => textareaRef.current?.focus(),
  }));

  const errorLine = error
    ? { icon: "alert", text: error }
    : keyMissing && content
      ? { icon: "key", text: "Set an encryption key of at least 8 characters." }
      : tooLarge
        ? { icon: "alert", text: "Too large. Reduce the paste or add an API key in settings." }
        : null;

  return (
    <section className="editor card">
      <div className="editor-toolbar">
        <Icon name="tag" size={15} className="field-icon" />
        <input
          className="title-input"
          type="text"
          placeholder="Untitled paste"
          maxLength={200}
          aria-label="Paste title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="editor-actions">
          <button type="button" className="ghost" onClick={() => fileInputRef.current?.click()}>
            <Icon name="upload" size={14} />
            upload
          </button>
          <button type="button" className="ghost" onClick={clearAll}>
            <Icon name="eraser" size={14} />
            clear
          </button>
        </div>
        <input
          type="file"
          hidden
          ref={fileInputRef}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void loadFile(file);
            e.target.value = "";
          }}
        />
      </div>

      <div
        className={`editor-body${dragging ? " dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void loadFile(file);
        }}
      >
        <textarea
          className="editor-textarea"
          spellCheck={false}
          placeholder="Paste or type anything… pick a language for highlighting or leave it on auto-detect. Drop a file to load it. Ctrl/Cmd + Enter to paste."
          ref={textareaRef}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            scheduleDetect(e.target.value);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
            if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
              e.preventDefault();
              const el = e.currentTarget;
              const { selectionStart: s, selectionEnd: end } = el;
              el.setRangeText("  ", s, end, "end");
              setContent(el.value);
            }
          }}
        />
        {dragging ? (
          <div className="drop-overlay">
            <Icon name="upload" size={20} />
            drop file to load
          </div>
        ) : null}
      </div>

      <div className="editor-options">
        <Field
          label="Language"
          iconName="code"
          extra={<span className="muted small">{language === "auto" && detected ? `detected: ${detected}` : ""}</span>}
        >
          <Dropdown options={languageOptions} value={language} iconName="code" searchable onChange={setLanguage} />
        </Field>
        {!edit ? (
          <>
            <Field label="Expires" iconName="hourglass">
              <Dropdown options={expiryOptions} value={expire} iconName="hourglass" onChange={setExpire} />
            </Field>
            <Field label="Visibility" iconName="globe">
              <Dropdown options={VISIBILITY} value={visibility} iconName="globe" onChange={(v) => setVisibility(v as Visibility)} />
            </Field>
            <Field label="Password" iconName="key">
              <input
                className="field-input"
                type="password"
                placeholder="optional"
                autoComplete="new-password"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field label="Custom slug" iconName="link">
              <input
                className="field-input"
                type="text"
                placeholder="optional, e.g. my-notes"
                maxLength={40}
                spellCheck={false}
                autoCapitalize="off"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </Field>
            <label className="switch">
              <input
                type="checkbox"
                checked={burn}
                onChange={(e) => {
                  setBurn(e.target.checked);
                  if (e.target.checked) setDiscussion(false);
                }}
              />
              <span>Burn after read</span>
            </label>
            <label className="switch">
              <input
                type="checkbox"
                checked={discussion}
                disabled={burn}
                onChange={(e) => setDiscussion(e.target.checked)}
              />
              <span>Open discussion</span>
            </label>
            <AttachmentField file={attachment} encrypted={isEncrypted} onChange={setAttachment} onError={setError} />
          </>
        ) : null}
      </div>

      {isEncrypted && !edit ? (
        <EncryptionPanel keyValue={keyValue} onKeyChange={setKeyValue} keyInLink={keyInLink} onKeyInLinkChange={setKeyInLink} />
      ) : null}

      <div className="editor-footer">
        <div className={`usage${tooLarge ? " over" : ""}`}>
          <div className="usage-bar">
            <div className="usage-fill" style={{ width: "100%", transform: `scaleX(${Math.min(1, byteSize / maxBytes)})` }} />
          </div>
          <span>
            {formatBytes(byteSize)} / {formatBytes(maxBytes)}
            {content ? ` · ${countLines(content)} lines` : ""}
            {isEncrypted ? " · encrypted" : ""}
          </span>
        </div>
      </div>
      {errorLine ? (
        <p className="error">
          <Icon name={errorLine.icon} size={14} />
          {errorLine.text}
        </p>
      ) : null}
    </section>
  );
});
