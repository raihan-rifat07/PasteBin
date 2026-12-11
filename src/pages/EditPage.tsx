import { useEffect, useRef, useState } from "react";
import { useActionBar } from "@/hooks/useActionBar";
import { Icon } from "@/components/ui/Icon";
import { Editor, type EditorHandle, type EditorValues } from "@/features/editor/Editor";
import { ApiError, api } from "@/services/api";
import { decryptText } from "@/lib/crypto";
import { useRouter } from "@/lib/router";
import { findHistory } from "@/lib/store";
import { toast } from "@/lib/toast";

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <section className="card empty-state">
      <Icon name="alert" size={28} />
      <h1>{title}</h1>
      <p className="muted">{message}</p>
      <a className="primary" href="/account">
        <Icon name="back" size={15} />
        My pastes
      </a>
    </section>
  );
}

interface LoadedPaste {
  title: string | null;
  content: string;
  language: string;
  encrypted: boolean;
}

export function EditPage({ id }: { id: string }) {
  const { navigate } = useRouter();
  const editorRef = useRef<EditorHandle>(null);
  const [editorState, setEditorState] = useState({ canSubmit: false, submitting: false });
  const [paste, setPaste] = useState<LoadedPaste | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(null);

  const entry = findHistory(id);
  const noToken = !entry || !entry.delete_token;

  useEffect(() => {
    if (noToken) return;
    let alive = true;
    (async () => {
      try {
        const meta = await api.meta(id);
        let password: string | null = null;
        let encryptionKey: string | null = null;
        if (meta.protected) {
          password = window.prompt("This paste is password-protected. Enter its password:");
          if (!password) return navigate(`/p/${id}`, true);
        }
        if (meta.encrypted) {
          encryptionKey = window.prompt("This paste is encrypted. Enter its encryption key:");
          if (!encryptionKey) return navigate(`/p/${id}`, true);
        }
        const full = await api.view(id, password);
        const content = meta.encrypted && encryptionKey ? await decryptText(full.content, encryptionKey) : full.content;
        if (!alive) return;
        setKey(encryptionKey);
        setPaste({ title: full.title, content, language: full.language, encrypted: full.encrypted });
        requestAnimationFrame(() => editorRef.current?.focus());
      } catch (cause) {
        if (alive) setLoadError(cause instanceof ApiError || cause instanceof Error ? cause.message : "Unknown error.");
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useActionBar(
    paste
      ? [
          {
            id: "save",
            label: "Save changes",
            icon: "check",
            primary: true,
            disabled: !editorState.canSubmit,
            busy: editorState.submitting,
            busyLabel: "Saving…",
            onClick: () => editorRef.current?.submit(),
          },
          "sep",
          {
            label: "Cancel",
            icon: "x",
            onClick: () => navigate(`/p/${id}${key ? `#key=${encodeURIComponent(key)}` : ""}`),
          },
        ]
      : null,
    [paste, editorState, key],
  );

  if (noToken) {
    return (
      <div className="page">
        <EmptyState
          title="Cannot edit this paste"
          message="Only the browser that created a paste holds its edit token. Open it from My pastes on that device."
        />
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="page">
        <EmptyState title="Cannot load paste" message={loadError} />
      </div>
    );
  }
  if (!paste) {
    return (
      <div className="page">
        <p className="muted">
          <Icon name="loader" size={14} className="spin" />
          loading…
        </p>
      </div>
    );
  }

  const onSubmit = async (v: EditorValues) => {
    await api.update(id, entry.delete_token as string, {
      content: v.content,
      title: v.title || "",
      language: v.language,
    });
    toast("Changes saved.");
    navigate(`/p/${id}${key ? `#key=${encodeURIComponent(key)}` : ""}`);
  };

  return (
    <div className="page">
      <h1>
        <Icon name="edit" size={22} />
        Editing {paste.title || id}
      </h1>
      <Editor
        ref={editorRef}
        mode="edit"
        initial={{ title: paste.title, content: paste.content, language: paste.language, encrypted: paste.encrypted, key }}
        onSubmit={onSubmit}
        onChange={setEditorState}
      />
    </div>
  );
}
