"use strict";

const { parseExternalPasteId } = require("./helpers");
const { createPaste, ValidationError, UpstreamError } = require("./paste-service");

const UA = "PasteNexus/2.0 (+self-hosted paste import)";

async function importFromExternal({ source, visibility, expire, privileged }) {
  const id = parseExternalPasteId(source);
  if (!id) throw new ValidationError("That doesn't look like a Pastebin URL or ID.");

  const url = `https://pastebin.com/raw/${id}`;
  let res;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/plain" },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    });
  } catch (e) {
    if (e.name === "TimeoutError" || e.name === "AbortError") throw new UpstreamError("The source site did not respond in time.");
    throw new UpstreamError("Could not reach pastebin.com.");
  }

  const body = await res.text();
  const looksLikeHtml = /^\s*<(!doctype|html)/i.test(body);
  if (!res.ok || looksLikeHtml || !body.trim()) {
    throw new ValidationError(`Source paste "${id}" was not found, is private, or has expired.`);
  }

  return createPaste({
    content: body,
    title: `Imported from ${id}`,
    language: "auto",
    visibility,
    expire,
    sourceUrl: url,
    privileged,
  });
}

module.exports = { importFromExternal };
