import { Icon } from "@/components/ui/Icon";
import { renderCode, renderMarkdown } from "@/lib/render";

interface PasteContentProps {
  text: string;
  language: string;
  tab: "rendered" | "raw";
  markdown: boolean;
  wrap: boolean;
}

export function PasteContent({ text, language, tab, markdown, wrap }: PasteContentProps) {
  if (tab === "raw") {
    return (
      <section className="card raw-card">
        <pre className="raw-block">
          <code>{text}</code>
        </pre>
      </section>
    );
  }
  if (language === "html") {
    return (
      <section className="card rendered frame-card">
        <iframe className="html-frame" sandbox="" referrerPolicy="no-referrer" title="HTML preview" srcDoc={text} />
      </section>
    );
  }
  const html = markdown ? renderMarkdown(text) : renderCode(text, language, wrap);
  return (
    <section className={`card rendered${markdown ? "" : " code-card"}`}>
      <article className={markdown ? "prose" : undefined} dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
}

interface PasteToolbarProps {
  tab: "rendered" | "raw";
  onTabChange: (tab: "rendered" | "raw") => void;
  language: string;
  markdown: boolean;
  onMarkdownChange: (value: boolean) => void;
  wrap: boolean;
  onWrapChange: (value: boolean) => void;
}

export function PasteToolbar({ tab, onTabChange, language, markdown, onMarkdownChange, wrap, onWrapChange }: PasteToolbarProps) {
  const tabButton = (name: "rendered" | "raw", label: string, iconName: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === name}
      className={tab === name ? "active" : undefined}
      onClick={() => onTabChange(name)}
    >
      <Icon name={iconName} size={13} />
      {label}
    </button>
  );

  return (
    <div className="paste-toolbar">
      <div className="tabs" role="tablist">
        {tabButton("rendered", "rendered", "paintbrush")}
        {tabButton("raw", "raw", "code")}
      </div>
      <div className="toolbar-actions">
        {tab === "rendered" && language !== "html" && language !== "markdown" ? (
          <label className="switch">
            <input type="checkbox" checked={markdown} onChange={(e) => onMarkdownChange(e.target.checked)} />
            <span>markdown</span>
          </label>
        ) : null}
        {tab === "rendered" && !markdown && language !== "html" ? (
          <label className="switch">
            <input type="checkbox" checked={wrap} onChange={(e) => onWrapChange(e.target.checked)} />
            <span>wrap</span>
          </label>
        ) : null}
      </div>
    </div>
  );
}
