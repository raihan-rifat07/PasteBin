import { useEffect, useRef, useState } from "react";
import { useActionBar } from "@/hooks/useActionBar";
import { Icon } from "@/components/ui/Icon";
import { PasteList } from "@/components/ui/PasteList";
import { Editor, type EditorHandle, type EditorValues } from "@/features/editor/Editor";
import { api } from "@/services/api";
import { copyText } from "@/lib/dom";
import { formatBytes } from "@/lib/format";
import { useRouter } from "@/lib/router";
import { addHistory } from "@/lib/store";
import { toast } from "@/lib/toast";
import type { PasteListItem, ServerStatus } from "@/types";

const CHIPS: [string, string][] = [
  ["lock", "E2E encryption"],
  ["flame", "Burn after read"],
  ["message", "Discussion"],
  ["paperclip", "Attachments"],
  ["history", "Revisions"],
  ["terminal", "CLI"],
];

export function HomePage() {
  const { navigate } = useRouter();
  const editorRef = useRef<EditorHandle>(null);
  const [editorState, setEditorState] = useState({ canSubmit: false, submitting: false });
  const [recent, setRecent] = useState<{ items: PasteListItem[]; status: ServerStatus } | null>(null);

  useEffect(() => {
    Promise.all([api.list({ limit: 8 }), api.status()])
      .then(([list, status]) => setRecent({ items: list.items, status }))
      .catch(() => {});
    editorRef.current?.focus();
  }, []);

  useActionBar(
    [
      {
        id: "paste",
        label: "Paste",
        icon: "clipboard",
        primary: true,
        title: "Paste (Ctrl/Cmd+Enter)",
        disabled: !editorState.canSubmit,
        busy: editorState.submitting,
        busyLabel: "Pasting…",
        onClick: () => editorRef.current?.submit(),
      },
      "sep",
      { label: "Upload", icon: "upload", onClick: () => editorRef.current?.pickFile() },
      { label: "Clear", icon: "eraser", onClick: () => editorRef.current?.clearAll() },
      "sep",
      { label: "Explore", icon: "compass", onClick: () => navigate("/explore") },
    ],
    [editorState],
  );

  const onSubmit = async (v: EditorValues) => {
    const paste = await api.create({
      content: v.content,
      title: v.title,
      language: v.language,
      visibility: v.visibility,
      password: v.password,
      burn_after_read: v.burn_after_read,
      discussion: v.discussion,
      attachment: v.attachment,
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
  };

  return (
    <div className="page home">
      <section className="hero">
        <h1>PasteBin</h1>
        <p>Fast, private pastes with end-to-end encryption, burn-after-read and a full API + CLI.</p>
        <div className="chips">
          {CHIPS.map(([iconName, label]) => (
            <span key={label} className="chip">
              <Icon name={iconName} size={12} />
              {label}
            </span>
          ))}
        </div>
      </section>

      <Editor ref={editorRef} mode="create" onSubmit={onSubmit} onChange={setEditorState} />

      {recent ? (
        <section className="recent">
          <header className="section-header">
            <h2 className="section-title">
              <Icon name="history" size={16} />
              Recent public pastes
            </h2>
            <span className="muted section-title">
              <Icon name="bars" size={14} />
              {recent.status.total_pastes} pastes · {formatBytes(recent.status.total_bytes)} stored
            </span>
          </header>
          {recent.items.length === 0 ? (
            <p className="muted empty">
              <Icon name="zap" size={14} />
              Nothing public yet. Pick Public visibility to list a paste here.
            </p>
          ) : (
            <>
              <PasteList items={recent.items} />
              <div className="pager">
                <a className="mini" href="/explore">
                  Browse all
                  <Icon name="compass" size={13} />
                </a>
              </div>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
