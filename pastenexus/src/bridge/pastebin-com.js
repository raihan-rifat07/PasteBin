"use strict";

const API = "https://pastebin.com/api";
const UA = "PasteNexus/2.0 (+pastebin.com bridge)";

class BridgeError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "BridgeError";
    this.status = status || 502;
  }
}

const FORMATS = [
  "text", "bash", "c", "cpp", "csharp", "css", "diff", "go", "html5", "java", "javascript", "json", "kotlin",
  "lua", "makefile", "markdown", "objc", "perl", "php", "powershell", "python", "ruby", "rust", "scala", "sql",
  "swift", "typescript", "vb", "xml", "yaml",
];

const EXPIRY = { never: "N", "10m": "10M", "1h": "1H", "1d": "1D", "1w": "1W", "2w": "2W", "1m": "1M", "6m": "6M", "1y": "1Y" };
const PRIVACY = { public: "0", unlisted: "1", private: "2" };

const LANGUAGE_MAP = {
  plaintext: "text", html: "html5", objectivec: "objc", vbnet: "vb", shell: "bash", jsx: "javascript", tsx: "typescript",
};

function mapFormat(language) {
  if (!language) return "text";
  const id = String(language).toLowerCase();
  const mapped = LANGUAGE_MAP[id] || id;
  return FORMATS.includes(mapped) ? mapped : "text";
}

function decodeEntities(value) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseXmlItems(xml, tag) {
  const items = [];
  const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g");
  let match;
  while ((match = re.exec(xml))) {
    const item = {};
    const fieldRe = /<(\w+)>([\s\S]*?)<\/\1>/g;
    let field;
    while ((field = fieldRe.exec(match[1]))) item[field[1]] = decodeEntities(field[2].trim());
    items.push(item);
  }
  return items;
}

function normalizeItem(item) {
  const key = item.paste_key;
  return {
    id: key,
    title: item.paste_title || null,
    format: item.paste_format_short || null,
    format_long: item.paste_format_long || null,
    size_bytes: item.paste_size ? Number(item.paste_size) : null,
    views: item.paste_hits ? Number(item.paste_hits) : null,
    private: item.paste_private !== undefined ? Number(item.paste_private) : null,
    created_at: item.paste_date ? new Date(Number(item.paste_date) * 1000).toISOString() : null,
    expires_at: item.paste_expire_date && item.paste_expire_date !== "0"
      ? new Date(Number(item.paste_expire_date) * 1000).toISOString()
      : null,
    url: item.paste_url || (key ? `https://pastebin.com/${key}` : null),
    raw_url: key ? `https://pastebin.com/raw/${key}` : null,
  };
}

async function call(endpoint, params) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") body.set(k, String(v));
  }
  let res;
  try {
    res = await fetch(`${API}/${endpoint}`, {
      method: "POST",
      headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    if (e.name === "TimeoutError" || e.name === "AbortError") throw new BridgeError("pastebin.com did not respond in time.", 504);
    throw new BridgeError("Could not reach pastebin.com.", 502);
  }
  const text = (await res.text()).trim();
  if (/^Bad API request/i.test(text)) throw new BridgeError(text.replace(/^Bad API request,\s*/i, ""), 400);
  if (!res.ok) throw new BridgeError(`pastebin.com responded with ${res.status}.`, 502);
  return text;
}

function requireDevKey(devKey) {
  if (!devKey) throw new BridgeError("A pastebin.com developer key is required (X-Pastebin-Dev-Key header or PASTEBIN_DEV_KEY).", 400);
  return devKey;
}

async function createPaste({ devKey, userKey, content, title, language, visibility, expire }) {
  if (typeof content !== "string" || !content.trim()) throw new BridgeError("`content` is required.", 400);
  const privacy = PRIVACY[visibility || "unlisted"];
  if (privacy === undefined) throw new BridgeError("`visibility` must be public, unlisted or private.", 400);
  if (privacy === "2" && !userKey) throw new BridgeError("Private pastes need a user key (login first).", 400);
  const exp = EXPIRY[expire || "1d"];
  if (!exp) throw new BridgeError("`expire` must be one of never, 10m, 1h, 1d, 1w, 2w, 1m, 6m, 1y.", 400);

  const url = await call("api_post.php", {
    api_dev_key: requireDevKey(devKey),
    api_option: "paste",
    api_paste_code: content,
    api_paste_name: title,
    api_paste_format: mapFormat(language),
    api_paste_private: privacy,
    api_paste_expire_date: exp,
    api_user_key: userKey,
  });
  const id = url.split("/").filter(Boolean).pop();
  return { id, url, raw_url: `https://pastebin.com/raw/${id}` };
}

async function login({ devKey, username, password }) {
  if (!username || !password) throw new BridgeError("`username` and `password` are required.", 400);
  const userKey = await call("api_login.php", {
    api_dev_key: requireDevKey(devKey),
    api_user_name: username,
    api_user_password: password,
  });
  return { user_key: userKey };
}

async function listUserPastes({ devKey, userKey, limit }) {
  if (!userKey) throw new BridgeError("`user_key` is required.", 400);
  const capped = Math.min(Math.max(Number(limit) || 50, 1), 1000);
  const xml = await call("api_post.php", {
    api_dev_key: requireDevKey(devKey),
    api_user_key: userKey,
    api_option: "list",
    api_results_limit: capped,
  });
  return parseXmlItems(xml, "paste").map(normalizeItem);
}

async function trends({ devKey }) {
  const xml = await call("api_post.php", { api_dev_key: requireDevKey(devKey), api_option: "trends" });
  return parseXmlItems(xml, "paste").map(normalizeItem);
}

async function deletePaste({ devKey, userKey, id }) {
  if (!userKey) throw new BridgeError("`user_key` is required.", 400);
  if (!id) throw new BridgeError("`id` is required.", 400);
  await call("api_post.php", {
    api_dev_key: requireDevKey(devKey),
    api_user_key: userKey,
    api_option: "delete",
    api_paste_key: id,
  });
  return { deleted: true };
}

async function userInfo({ devKey, userKey }) {
  if (!userKey) throw new BridgeError("`user_key` is required.", 400);
  const xml = await call("api_post.php", {
    api_dev_key: requireDevKey(devKey),
    api_user_key: userKey,
    api_option: "userdetails",
  });
  const [info] = parseXmlItems(xml, "user");
  if (!info) throw new BridgeError("Unexpected response from pastebin.com.", 502);
  return {
    name: info.user_name,
    format: info.user_format_short,
    expiration: info.user_expiration,
    avatar_url: info.user_avatar_url,
    private: Number(info.user_private),
    website: info.user_website || null,
    email: info.user_email || null,
    location: info.user_location || null,
    account_type: Number(info.user_account_type) === 1 ? "pro" : "normal",
  };
}

async function rawPaste({ devKey, userKey, id }) {
  if (!/^[a-zA-Z0-9]{1,20}$/.test(id || "")) throw new BridgeError("Invalid paste id.", 400);
  if (userKey) {
    const text = await call("api_raw.php", {
      api_dev_key: requireDevKey(devKey),
      api_user_key: userKey,
      api_option: "show_paste",
      api_paste_key: id,
    });
    return text;
  }
  let res;
  try {
    res = await fetch(`https://pastebin.com/raw/${id}`, {
      headers: { "User-Agent": UA, Accept: "text/plain" },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new BridgeError("Could not reach pastebin.com.", 502);
  }
  const body = await res.text();
  if (!res.ok || /^\s*<(!doctype|html)/i.test(body) || !body.trim()) {
    throw new BridgeError("Paste not found, is private, or has expired.", 404);
  }
  return body;
}

module.exports = {
  BridgeError, FORMATS, createPaste, login, listUserPastes, trends, deletePaste, userInfo, rawPaste, mapFormat,
};
