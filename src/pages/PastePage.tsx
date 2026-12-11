import { useCallback, useEffect, useRef, useState } from "react";
import type { BarItem } from "@/components/layout/ActionBar";
import { useActionBar } from "@/hooks/useActionBar";
import { Icon } from "@/components/ui/Icon";
import { AttachmentCard } from "@/features/paste/AttachmentCard";
import { CommentsSection } from "@/features/paste/CommentsSection";
import { GateCard } from "@/features/paste/GateCard";
import { PasteContent, PasteToolbar } from "@/features/paste/PasteContent";
import { PasteHeader } from "@/features/paste/PasteHeader";
import { RevisionsModal } from "@/features/paste/RevisionsModal";
import { ApiError, api } from "@/services/api";
import { decryptText } from "@/lib/crypto";
import { copyText, saveFile } from "@/lib/dom";
import { extensionFor } from "@/lib/format";
import { currentQuery, useRouter } from "@/lib/router";
import { addHistory, findHistory, getSettings, removeHistory, saveSettings } from "@/lib/store";
import { toast } from "@/lib/toast";
import type { PasteMeta } from "@/types";

function keyFromUrl(): string | null {
  const query = currentQuery().get("key");
  if (query) return query;
  const match = /(?:^#|&)key=([^&]+)/.exec(location.hash);
  return match ? decodeURIComponent(match[1]) : null;
}

type Phase =
  | { kind: "loading" }
  | { kind: "fail"; code: string; message: string }
  | { kind: "password"; error?: string }
  | { kind: "key"; error?: string; text?: string }
  | { kind: "burn" }
  | { kind: "ready" };

export function PastePage({ id }: { id: string }) {
  const { navigate } = useRouter();
  const [meta, setMeta] = useState<PasteMeta | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [password, setPassword] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(() => keyFromUrl());
  const [text, setText] = useState<string | null>(null);
  const [tab, setTab] = useState<"rendered" | "raw">("rendered");
  const [markdown, setMarkdown] = useState(false);
  const [wrap, setWrap] = useState(getSettings().wrap);
  const [showRevisions, setShowRevisions] = useState(false);
  const confirmedRef = useRef(false);
  const cipherRef = useRef<string | null>(null);

  const fail = useCallback((cause: unknown) => {
    const code = cause instanceof ApiError ? cause.code : "error";
    const message = cause instanceof Error ? cause.message : "Could not load this paste.";
    setPhase({ kind: "fail", code, message });
  }, []);

  const step = useCallback(
    async (m: PasteMeta, pw: string | null, k: string | null) => {
      if (m.protected && pw === null) {
        setPhase({ kind: "password" });
        return;
      }
      if (m.encrypted && !k) {
        setPhase({ kind: "key" });
        return;
      }
      if (m.burn_after_read && !confirmedRef.current && cipherRef.current === null) {
        setPhase({ kind: "burn" });
        return;
      }

      let cipher = cipherRef.current;
      if (cipher === null) {
        try {
          const full = await api.view(id, pw);
          setMeta(full);
          m = full;
          cipher = full.content;
          cipherRef.current = cipher;
          if (!m.burn_after_read) confirmedRef.current = true;
        } catch (cause) {
          if (cause instanceof ApiError && cause.code === "WRONG_PASSWORD") {
            setPassword(null);
            setPhase({ kind: "password", error: cause.message });
            return;
          }
          fail(cause);
          return;
        }
      }

      if (m.encrypted) {
        try {
          setText(await decryptText(cipher, k as string));
        } catch (cause) {
          const previous = k || "";
          setKey(null);
          setPhase({
            kind: "key",
            text: `Could not decrypt with “${previous.slice(0, 4)}…”.`,
            error: cause instanceof Error ? cause.message : undefined,
          });
          return;
        }
      } else {
        setText(cipher);
      }
      setMarkdown(m.language === "markdown");
      setPhase({ kind: "ready" });
    },
    [id, fail],
  );

  useEffect(() => {
    let alive = true;
    api.meta(id)
      .then((m) => {
        if (!alive) return;
        setMeta(m);
        void step(m, null, keyFromUrl());
      })
      .catch((cause) => alive && fail(cause));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const owner = findHistory(id);
  const shareUrl = meta
    ? `${location.origin}/p/${id}${meta.encrypted && key ? `#key=${encodeURIComponent(key)}` : ""}`
    : "";

  const fork = async () => {
    if (!meta) return;
    try {
      const paste = await api.fork(id, { password: password || undefined });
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
      toast("Forked. You own the copy.");
      navigate(`/p/${paste.id}${meta.encrypted && key ? `#key=${encodeURIComponent(key)}` : ""}`);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Fork failed.", "error");
    }
  };

  const remove = async () => {
    if (!owner?.delete_token) return;
    if (!window.confirm("Delete this paste permanently?")) return;
    try {
      await api.remove(id, owner.delete_token);
      removeHistory(id);
      toast("Paste deleted");
      navigate("/");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Delete failed.", "error");
    }
  };

  const actions: BarItem[] | null =
    phase.kind === "ready" && meta && text !== null
      ? [
          {
            label: "Copy",
            icon: "copy",
            title: "Copy contents",
            onClick: async () => toast((await copyText(text)) ? "Copied to clipboard" : "Copy failed"),
          },
          {
            label: "Link",
            icon: "link",
            title: "Copy share link",
            onClick: async () => toast((await copyText(shareUrl)) ? "Link copied" : "Copy failed"),
          },
          ...(!meta.encrypted && !meta.protected
            ? [{ label: "Raw", icon: "code", href: `/raw/${id}`, external: true, title: "Open raw text" } as BarItem]
            : []),
          {
            label: "Download",
            icon: "download",
            onClick: () =>
              saveFile(`${(meta.title || meta.id).replace(/[^\w.\- ]+/g, "_")}.${extensionFor(meta.language)}`, text),
          },
          "sep",
          { label: "Fork", icon: "fork", onClick: () => void fork() },
          ...(owner?.delete_token
            ? ([
                { label: "Edit", icon: "edit", onClick: () => navigate(`/edit/${id}`) },
                { label: "History", icon: "history", onClick: () => setShowRevisions(true) },
                "sep",
                { label: "Delete", icon: "trash", danger: true, onClick: () => void remove() },
              ] as BarItem[])
            : []),
        ]
      : null;

  useActionBar(actions, [phase.kind, meta, text, key, password]);

  if (phase.kind === "fail") {
    return (
      <div className="page paste-page">
        <section className="card empty-state">
          <Icon name="search" size={28} />
          <h1>{phase.code === "NOT_FOUND" ? "Paste not found" : "Something went wrong"}</h1>
          <p className="muted">{phase.message}</p>
          <a className="primary" href="/">
            <Icon name="back" size={15} />
            Make a new paste
          </a>
        </section>
      </div>
    );
  }

  if (!meta || phase.kind === "loading") {
    return (
      <div className="page paste-page">
        <p className="muted">
          <Icon name="loader" size={14} className="spin" />
          loading…
        </p>
      </div>
    );
  }

  return (
    <div className="page paste-page">
      <PasteHeader meta={meta} />

      {phase.kind === "password" ? (
        <GateCard
          iconName="key"
          title="Password required"
          text={phase.error ? "That password was not accepted." : "This paste is password-protected."}
          placeholder="password"
          button="unlock"
          error={phase.error}
          onSubmit={(v) => {
            setPassword(v);
            return step(meta, v, key);
          }}
        />
      ) : null}

      {phase.kind === "key" ? (
        <GateCard
          iconName="lock"
          title="Encrypted paste"
          text={phase.text || "Enter the encryption key to view this paste."}
          placeholder="encryption key"
          button="unlock"
          error={phase.error}
          onSubmit={(v) => {
            setKey(v);
            return step(meta, password, v);
          }}
        />
      ) : null}

      {phase.kind === "burn" ? (
        <section className="card locked-state">
          <Icon name="flame" size={26} />
          <h2>Burn after read</h2>
          <p className="muted">This paste self-destructs the moment it is revealed. It cannot be opened again.</p>
          <button
            className="primary"
            type="button"
            onClick={() => {
              confirmedRef.current = true;
              void step(meta, password, key);
            }}
          >
            <Icon name="eye" size={15} />
            Reveal and destroy
          </button>
        </section>
      ) : null}

      {phase.kind === "ready" && text !== null ? (
        <>
          {meta.burn_after_read ? (
            <p className="notice">
              <Icon name="flame" size={14} />
              This paste was destroyed when you revealed it. Copy or download it now; reloading will not bring it back.
            </p>
          ) : null}
          <PasteToolbar
            tab={tab}
            onTabChange={setTab}
            language={meta.language}
            markdown={markdown}
            onMarkdownChange={setMarkdown}
            wrap={wrap}
            onWrapChange={(v) => {
              setWrap(v);
              saveSettings({ wrap: v });
            }}
          />
          <PasteContent text={text} language={meta.language} tab={tab} markdown={markdown} wrap={wrap} />
          {meta.has_attachment ? (
            <AttachmentCard meta={meta} encryptionKey={key} password={password} />
          ) : null}
          {meta.discussion ? (
            <CommentsSection
              pasteId={id}
              encrypted={meta.encrypted}
              encryptionKey={key}
              password={password}
              initialCount={meta.comment_count}
            />
          ) : null}
        </>
      ) : null}

      {showRevisions && owner?.delete_token ? (
        <RevisionsModal
          pasteId={id}
          token={owner.delete_token}
          encrypted={meta.encrypted}
          encryptionKey={key}
          onClose={() => setShowRevisions(false)}
          onRestored={() => {
            cipherRef.current = null;
            setText(null);
            confirmedRef.current = false;
            api.meta(id)
              .then((m) => {
                setMeta(m);
                void step(m, password, key);
              })
              .catch(fail);
          }}
        />
      ) : null}
    </div>
  );
}
