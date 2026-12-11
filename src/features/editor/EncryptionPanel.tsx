import { Icon } from "@/components/ui/Icon";
import { generateKey } from "@/lib/crypto";

interface EncryptionPanelProps {
  keyValue: string;
  onKeyChange: (value: string) => void;
  keyInLink: boolean;
  onKeyInLinkChange: (value: boolean) => void;
}

export function EncryptionPanel({ keyValue, onKeyChange, keyInLink, onKeyInLinkChange }: EncryptionPanelProps) {
  return (
    <div className="encryption-panel">
      <div className="encryption-heading">
        <Icon name="lock" size={14} />
        <span>End-to-end encrypted in your browser. The key never reaches the server.</span>
      </div>
      <div className="row">
        <input
          className="key-input"
          type="text"
          placeholder="encryption key (8+ characters)"
          autoComplete="off"
          spellCheck={false}
          value={keyValue}
          onChange={(e) => onKeyChange(e.target.value)}
        />
        <button
          type="button"
          className="ghost"
          onClick={() => onKeyChange(generateKey())}
        >
          <Icon name="refresh" size={14} />
          generate
        </button>
      </div>
      <label className="switch">
        <input type="checkbox" checked={keyInLink} onChange={(e) => onKeyInLinkChange(e.target.checked)} />
        <span>include the key in the share link (#key=…)</span>
      </label>
      <p className="muted small">
        The paste body, comments and attachment are encrypted; title, language, size and expiry stay visible so the
        link can prompt for the key.
      </p>
    </div>
  );
}
