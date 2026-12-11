import { Icon } from "@/components/ui/Icon";
import { formatBytes, timeAgo } from "@/lib/format";
import { useRouter } from "@/lib/router";
import type { PasteListItem } from "@/types";

export function PasteList({ items }: { items: PasteListItem[] }) {
  const { navigate } = useRouter();
  return (
    <ul className="paste-list">
      {items.map((p) => (
        <li key={p.id}>
          <a
            className="paste-link"
            href={`/p/${p.id}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/p/${p.id}`);
            }}
          >
            <span className="paste-title">{p.title || p.id}</span>
            <span className="paste-id">{p.id}</span>
          </a>
          <div className="paste-meta">
            <span className="badge">{p.language}</span>
            {p.encrypted ? (
              <span className="badge subtle">
                <Icon name="lock" size={11} />
                encrypted
              </span>
            ) : null}
            {p.protected ? (
              <span className="badge subtle">
                <Icon name="key" size={11} />
                password
              </span>
            ) : null}
            <span className="meta-item">
              <Icon name="eye" size={13} />
              {p.views}
            </span>
            <span>{formatBytes(p.size_bytes)}</span>
            <span>{timeAgo(p.created_at)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
