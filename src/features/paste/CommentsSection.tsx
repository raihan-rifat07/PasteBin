import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/services/api";
import { decryptText, encryptText } from "@/lib/crypto";
import { formatDateTime, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";

interface CommentsSectionProps {
  pasteId: string;
  encrypted: boolean;
  encryptionKey: string | null;
  password: string | null;
  initialCount: number;
}

interface DisplayComment {
  id: number;
  text: string;
  created_at: string;
}

export function CommentsSection({ pasteId, encrypted, encryptionKey, password, initialCount }: CommentsSectionProps) {
  const [comments, setComments] = useState<DisplayComment[] | null>(null);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    try {
      const rows = await api.comments(pasteId, password);
      const decoded = await Promise.all(
        rows.map(async (row) => ({
          id: row.id,
          created_at: row.created_at,
          text: encrypted && encryptionKey ? await decryptText(row.content, encryptionKey).catch(() => "(could not decrypt)") : row.content,
        })),
      );
      setComments(decoded);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not load comments.", "error");
      setComments([]);
    }
  }, [pasteId, password, encrypted, encryptionKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const post = async () => {
    const text = draft.trim();
    if (!text || posting) return;
    setPosting(true);
    try {
      const content = encrypted && encryptionKey ? await encryptText(text, encryptionKey) : text;
      await api.addComment(pasteId, content, password);
      setDraft("");
      await load();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Could not post the comment.", "error");
    } finally {
      setPosting(false);
    }
  };

  const count = comments ? comments.length : initialCount;

  return (
    <section className="card comments-card">
      <h2 className="section-title">
        <Icon name="message" size={16} />
        Discussion
        <span className="muted small">
          {count} comment{count === 1 ? "" : "s"}
          {encrypted ? " · end-to-end encrypted" : ""}
        </span>
      </h2>
      {comments === null ? (
        <p className="muted">
          <Icon name="loader" size={14} className="spin" />
          loading…
        </p>
      ) : comments.length === 0 ? (
        <p className="muted empty">No comments yet. Start the discussion.</p>
      ) : (
        <ul className="comment-list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment">
              <div className="comment-meta muted small" title={formatDateTime(comment.created_at)}>
                {timeAgo(comment.created_at)}
              </div>
              <div className="comment-body">{comment.text}</div>
            </li>
          ))}
        </ul>
      )}
      <div className="comment-form">
        <textarea
          className="comment-input"
          placeholder="Write a comment…"
          aria-label="Write a comment"
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void post();
            }
          }}
        />
        <div className="row">
          <button type="button" className="primary" disabled={!draft.trim() || posting} onClick={() => void post()}>
            <Icon name={posting ? "loader" : "message"} size={15} className={posting ? "spin" : undefined} />
            {posting ? "Posting…" : "Post comment"}
          </button>
        </div>
      </div>
    </section>
  );
}
