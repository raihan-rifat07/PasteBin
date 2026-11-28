import { escapeHtml } from "./dom.js";

const vendor = window.Vendor || {};
const marked = vendor.Marked ? new vendor.Marked({ gfm: true, breaks: false }) : null;
const purify = vendor.DOMPurify;

if (purify) {
  purify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer nofollow");
    }
  });
}

function sanitize(html) {
  if (!purify) return escapeHtml(html);
  return purify.sanitize(html, { USE_PROFILES: { html: true }, FORBID_TAGS: ["style", "form", "iframe", "object", "embed"] });
}

export function renderMarkdown(source) {
  if (!marked) return `<pre class="hljs"><code>${escapeHtml(source)}</code></pre>`;
  return sanitize(marked.parse(source));
}

export function highlight(source, language) {
  const hljs = vendor.hljs;
  if (hljs && language && language !== "plaintext" && hljs.getLanguage(language)) {
    try {
      return hljs.highlight(source, { language, ignoreIllegals: true }).value;
    } catch {
      return escapeHtml(source);
    }
  }
  return escapeHtml(source);
}

export function renderCode(source, language, wrap) {
  const lines = source.split("\n").length;
  const gutter = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
  return `<div class="code-view hljs${wrap ? " wrap" : ""}"><pre class="gutter" aria-hidden="true">${gutter}</pre><pre><code>${highlight(source, language)}</code></pre></div>`;
}
