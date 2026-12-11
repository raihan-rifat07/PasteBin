import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/services/api";
import { decryptAttachment } from "@/lib/crypto";
import { saveBlob } from "@/lib/dom";
import { formatBytes } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { PasteMeta } from "@/types";

interface AttachmentCardProps {
  meta: PasteMeta;
  encryptionKey: string | null;
  password: string | null;
}

export function AttachmentCard({ meta, encryptionKey, password }: AttachmentCardProps) {
  const [busy, setBusy] = useState(false);
  const label = meta.attachment_filename || "Encrypted attachment";

  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await api.attachment(meta.id, password);
      if (meta.encrypted) {
        if (!encryptionKey) throw new Error("Encryption key required to download the attachment.");
        const envelope = await blob.text();
        const payload = await decryptAttachment(envelope, encryptionKey);
        saveBlob(payload.filename, new Blob([payload.bytes as BlobPart], { type: payload.mime }));
      } else {
        saveBlob(meta.attachment_filename || "attachment", blob);
      }
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "Download failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card attachment-card">
      <div className="attachment-row">
        <Icon name="paperclip" size={18} />
        <div className="grow">
          <div className="attachment-name">{label}</div>
          <div className="muted small">
            {meta.attachment_size !== null ? formatBytes(meta.attachment_size) : ""}
            {meta.encrypted ? " · encrypted with the paste key" : ""}
          </div>
        </div>
        <button type="button" className="primary" disabled={busy} onClick={() => void download()}>
          <Icon name={busy ? "loader" : "download"} size={15} className={busy ? "spin" : undefined} />
          {busy ? "Downloading…" : "Download"}
        </button>
      </div>
    </section>
  );
}
