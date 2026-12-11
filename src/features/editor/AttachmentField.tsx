import { useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatBytes } from "@/lib/format";

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

interface AttachmentFieldProps {
  file: File | null;
  encrypted: boolean;
  onChange: (file: File | null) => void;
  onError: (message: string) => void;
}

export function AttachmentField({ file, encrypted, onChange, onError }: AttachmentFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (next: File | null) => {
    if (next && next.size > MAX_ATTACHMENT_BYTES) {
      onError(`${next.name} is ${formatBytes(next.size)}, over the ${formatBytes(MAX_ATTACHMENT_BYTES)} attachment limit.`);
      return;
    }
    onChange(next);
  };

  return (
    <div className="field">
      <span className="field-label">
        <Icon name="paperclip" size={13} />
        Attachment
      </span>
      <input
        type="file"
        hidden
        ref={inputRef}
        onChange={(e) => {
          pick(e.target.files?.[0] || null);
          e.target.value = "";
        }}
      />
      {file ? (
        <div className="attachment-chip">
          <Icon name="file" size={14} />
          <span className="attachment-name">{file.name}</span>
          <span className="muted small">{formatBytes(file.size)}</span>
          <button type="button" className="mini" aria-label="Remove attachment" onClick={() => onChange(null)}>
            <Icon name="x" size={13} />
          </button>
        </div>
      ) : (
        <button type="button" className="ghost attachment-pick" onClick={() => inputRef.current?.click()}>
          <Icon name="paperclip" size={14} />
          attach a file (max {formatBytes(MAX_ATTACHMENT_BYTES)})
        </button>
      )}
      {file && encrypted ? <span className="muted small">encrypted with the paste key before upload</span> : null}
    </div>
  );
}
