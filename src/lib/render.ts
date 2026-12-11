import { Marked } from "marked";
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/common";

const marked = new Marked({ gfm: true, breaks: false });

DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A") {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer nofollow");
  }
});

export function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function sanitize(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "iframe", "object", "embed"],
  });
}

export function renderMarkdown(source: string): string {
  return sanitize(marked.parse(source) as string);
}

export function highlight(source: string, language: string): string {
  if (language && language !== "plaintext" && hljs.getLanguage(language)) {
    try {
      return hljs.highlight(source, { language, ignoreIllegals: true }).value;
    } catch {
      return escapeHtml(source);
    }
  }
  return escapeHtml(source);
}

export function renderCode(source: string, language: string, wrap: boolean): string {
  const lines = source.split("\n").length;
  const gutter = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
  return `<div class="code-view hljs${wrap ? " wrap" : ""}"><pre class="gutter" aria-hidden="true">${gutter}</pre><pre><code>${highlight(source, language)}</code></pre></div>`;
}
