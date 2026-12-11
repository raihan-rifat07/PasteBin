import { Icon } from "@/components/ui/Icon";
import { expiryText, formatBytes, formatDateTime, timeAgo } from "@/lib/format";
import type { PasteMeta } from "@/types";

export function PasteHeader({ meta }: { meta: PasteMeta }) {
  const m = meta;
  return (
    <header className="paste-header">
      <div className="paste-heading">
        <h1>{m.title || m.id}</h1>
        <div className="paste-meta">
          <span className="badge">{m.language}</span>
          <span className="meta-item" title={formatDateTime(m.created_at)}>
            <Icon name="clock" size={13} />
            {timeAgo(m.created_at)}
          </span>
          <span className="meta-item">
            <Icon name="hourglass" size={13} />
            {expiryText(m.expires_at)}
          </span>
          <span className="meta-item">
            <Icon name="eye" size={13} />
            {m.views} view{m.views === 1 ? "" : "s"}
          </span>
          <span className="meta-item">{formatBytes(m.size_bytes)}</span>
          {m.encrypted ? (
            <span className="badge subtle">
              <Icon name="lock" size={11} />
              encrypted
            </span>
          ) : null}
          {m.protected ? (
            <span className="badge subtle">
              <Icon name="key" size={11} />
              password
            </span>
          ) : null}
          {!m.encrypted && m.visibility === "public" ? (
            <span className="badge subtle">
              <Icon name="globe" size={11} />
              public
            </span>
          ) : null}
          {m.burn_after_read ? (
            <span className="badge danger">
              <Icon name="flame" size={11} />
              burn after read
            </span>
          ) : null}
          {m.discussion ? (
            <span className="badge subtle">
              <Icon name="message" size={11} />
              discussion
            </span>
          ) : null}
          {m.has_attachment ? (
            <span className="badge subtle">
              <Icon name="paperclip" size={11} />
              attachment
            </span>
          ) : null}
          {m.forked_from ? (
            <a className="badge subtle" href={`/p/${m.forked_from}`}>
              <Icon name="fork" size={11} />
              fork of {m.forked_from}
            </a>
          ) : null}
          {m.source_url ? (
            <a className="badge subtle" href={m.source_url} target="_blank" rel="noopener noreferrer">
              <Icon name="link" size={11} />
              imported
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}
