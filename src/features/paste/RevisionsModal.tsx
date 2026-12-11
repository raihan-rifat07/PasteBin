import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/services/api";
import { decryptText } from "@/lib/crypto";
import { formatBytes, formatDateTime } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Revision } from "@/types";

interface RevisionsModalProps {
  pasteId: string;
  token: string;
  encrypted: boolean;
  encryptionKey: string | null;
  onClose: () => void;
  onRestored: () => void;
}

export function RevisionsModal({ pasteId, token, encrypted, encryptionKey, onClose, onRestored }: RevisionsModalProps) {
  const [revisions, setRevisions] = useState<Revision[] | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    api.revisions(pasteId, token)
      .then(setRevisions)
      .catch((cause: Error) => {
        toast(cause.message, "error");
        onClose();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasteId, token]);

  const view = async (rev: Revision) => {
    try {
      const full = await api.revision(pasteId, rev.revision, token);
      setPreview(encrypted && encryptionKey ? await decryptText(full.content || "", encryptionKey) : full.content || "");
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not load the revision.", "error");
    }
  };

  const restore = async (rev: Revision) => {
    try {
      const full = await api.revision(pasteId, rev.revision, token);
      await api.update(pasteId, token, { content: full.content, title: full.title || "", language: full.language });
      toast("Revision restored");
      onClose();
      onRestored();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not restore the revision.", "error");
    }
  };

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Revision history">
        <h2>
          <Icon name="history" size={18} />
          Revision history
        </h2>
        {revisions === null ? (
          <p className="muted">
            <Icon name="loader" size={14} className="spin" />
            loading…
          </p>
        ) : revisions.length ? (
          <ul className="mine-list">
            {revisions.map((r) => (
              <li key={r.revision}>
                <div className="grow">
                  <strong>Revision {r.revision}</strong>
                  <div className="muted small">
                    {formatDateTime(r.created_at)} · {formatBytes(r.size_bytes)} · {r.language}
                  </div>
                </div>
                <div className="mine-actions">
                  <button type="button" className="mini" onClick={() => void view(r)}>
                    <Icon name="eye" size={13} />
                    view
                  </button>
                  <button type="button" className="mini" onClick={() => void restore(r)}>
                    <Icon name="refresh" size={13} />
                    restore
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No earlier revisions yet. Every edit saves the previous version here.</p>
        )}
        {preview !== null ? <pre className="result-box">{preview}</pre> : null}
        <div className="row">
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
