#!/usr/bin/env node
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const readline = require("readline");
const { execFileSync } = require("child_process");

const VERSION = "2.0.0";
const PREFIX = "paste-encrypted:v1:";
const CONFIG_DIR = process.env.PASTENEXUS_HOME || path.join(os.homedir(), ".config", "pastenexus");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");
const HISTORY_FILE = path.join(CONFIG_DIR, "history.json");

const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (text) => (tty ? `\x1b[${code}m${text}\x1b[0m` : String(text));
const c = { bold: paint("1"), dim: paint("2"), red: paint("31"), green: paint("32"), yellow: paint("33"), blue: paint("34"), cyan: paint("36"), magenta: paint("35") };

const BOOLEAN = new Set(["encrypt", "burn", "json", "raw", "copy", "help", "version", "no-key-in-url", "quiet", "stdin", "public", "unlisted"]);
const SHORT = { t: "title", l: "language", x: "expire", v: "visibility", p: "password", s: "slug", b: "burn", e: "encrypt", f: "file", o: "output", k: "key", q: "quiet", n: "limit", j: "json", h: "help", c: "copy" };

function parseArgs(argv) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") {
      rest.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
      if (BOOLEAN.has(name)) flags[name] = eq === -1 ? true : arg.slice(eq + 1) !== "false";
      else flags[name] = eq === -1 ? argv[++i] : arg.slice(eq + 1);
    } else if (/^-[a-zA-Z]$/.test(arg)) {
      const name = SHORT[arg[1]] || arg[1];
      if (BOOLEAN.has(name)) flags[name] = true;
      else flags[name] = argv[++i];
    } else {
      rest.push(arg);
    }
  }
  return { flags, rest };
}

function ensureDir() {
  fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  ensureDir();
  fs.writeFileSync(file, JSON.stringify(value, null, 2), { mode: 0o600 });
}

function loadConfig() {
  const stored = readJson(CONFIG_FILE, {});
  return {
    server: process.env.PASTENEXUS_SERVER || stored.server || "http://localhost:3000",
    apiKey: process.env.PASTENEXUS_API_KEY || stored.apiKey || "",
    devKey: process.env.PASTEBIN_DEV_KEY || stored.devKey || "",
    userKey: stored.userKey || "",
    expire: stored.expire || "",
    language: stored.language || "",
    visibility: stored.visibility || "",
  };
}

function saveConfigKey(key, value) {
  const stored = readJson(CONFIG_FILE, {});
  if (value === "" || value === undefined) delete stored[key];
  else stored[key] = value;
  writeJson(CONFIG_FILE, stored);
}

function history() {
  const list = readJson(HISTORY_FILE, []);
  return Array.isArray(list) ? list : [];
}

function remember(entry) {
  const list = history().filter((e) => e.id !== entry.id);
  list.unshift(entry);
  writeJson(HISTORY_FILE, list.slice(0, 500));
}

function forget(id) {
  writeJson(HISTORY_FILE, history().filter((e) => e.id !== id));
}

function tokenFor(id) {
  const found = history().find((e) => e.id === id);
  return found ? found.delete_token : "";
}

class CliError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code || 1;
  }
}

async function http(config, method, route, body, headers) {
  const url = `${config.server.replace(/\/+$/, "")}${route}`;
  const h = { Accept: "application/json", "User-Agent": `pastenexus-cli/${VERSION}`, ...headers };
  if (config.apiKey) h["X-API-Key"] = config.apiKey;
  if (body !== undefined) h["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(url, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  } catch (e) {
    throw new CliError(`Cannot reach ${config.server} (${e.cause && e.cause.code ? e.cause.code : e.message}). Set it with: pastenexus config set server <url>`);
  }
  const type = res.headers.get("content-type") || "";
  if (!type.includes("application/json")) {
    const text = await res.text();
    if (!res.ok) throw new CliError(`HTTP ${res.status}: ${text.slice(0, 200)}`);
    return text;
  }
  const json = await res.json();
  if (!json.success) throw new CliError(`${json.error.message} (${json.error.code})`);
  return json.data;
}

function b64u(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

async function deriveKey(passphrase, salt, iterations) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function encryptText(plaintext, passphrase) {
  const iterations = 210000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, iterations);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));
  return [PREFIX.slice(0, -1), String(iterations), b64u(salt), b64u(iv), b64u(new Uint8Array(cipher))].join(":");
}

async function decryptText(envelope, passphrase) {
  const parts = envelope.split(":");
  if (parts.length !== 6 || `${parts[0]}:${parts[1]}:` !== PREFIX) throw new CliError("Unsupported encrypted format.");
  const key = await deriveKey(passphrase, Buffer.from(parts[3], "base64url"), Number(parts[2]));
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(parts[4], "base64url") }, key, Buffer.from(parts[5], "base64url"));
    return new TextDecoder().decode(plain);
  } catch {
    throw new CliError("That key did not decrypt this paste.");
  }
}

function randomKey() {
  return b64u(crypto.getRandomValues(new Uint8Array(24)));
}

function parseTarget(input, config) {
  if (!input) throw new CliError("Missing paste id or URL.");
  let id = input.trim();
  let key = "";
  try {
    const u = new URL(id);
    const parts = u.pathname.split("/").filter(Boolean);
    id = parts[parts.length - 1] === "raw" || parts[parts.length - 1] === "download" ? parts[parts.length - 2] : parts[parts.length - 1];
    const match = /(?:^#|&)key=([^&]+)/.exec(u.hash);
    key = match ? decodeURIComponent(match[1]) : u.searchParams.get("key") || "";
    return { id, key, server: u.origin };
  } catch {
    return { id, key, server: config.server };
  }
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function resolveContent(flags, rest) {
  if (flags.text !== undefined) return String(flags.text);
  const file = flags.file || rest[0];
  if (file) {
    if (!fs.existsSync(file)) throw new CliError(`File not found: ${file}`);
    return fs.readFileSync(file, "utf8");
  }
  const piped = await readStdin();
  if (piped) return piped;
  throw new CliError("Nothing to paste. Pipe text in, pass a file, or use --text. Try: pastenexus ui");
}

function guessLanguage(file) {
  if (!file) return "";
  const ext = path.extname(file).slice(1).toLowerCase();
  return ext || "";
}

function copyToClipboard(text) {
  const attempts = process.platform === "darwin" ? [["pbcopy", []]]
    : process.platform === "win32" ? [["clip", []]]
      : [["wl-copy", []], ["xclip", ["-selection", "clipboard"]], ["xsel", ["--clipboard", "--input"]]];
  for (const [cmd, args] of attempts) {
    try {
      execFileSync(cmd, args, { input: text, stdio: ["pipe", "ignore", "ignore"] });
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

function out(flags, data, human) {
  if (flags.json) console.log(JSON.stringify(data, null, 2));
  else if (!flags.quiet) human();
}

function row(label, value) {
  console.log(`${c.dim(label.padEnd(10))} ${value}`);
}

function listTable(items) {
  if (!items.length) return console.log(c.dim("No pastes found."));
  for (const p of items) {
    const flagsText = [p.encrypted ? "enc" : "", p.protected ? "pw" : ""].filter(Boolean).join(",");
    console.log(`${c.cyan(p.id.padEnd(12))} ${c.magenta(String(p.language).padEnd(11))} ${String(p.views).padStart(5)}v ${String(p.size_bytes).padStart(8)}B  ${(p.title || c.dim("untitled")).toString().slice(0, 42)}${flagsText ? c.yellow(` [${flagsText}]`) : ""}`);
  }
}

async function cmdNew(config, flags, rest) {
  const raw = await resolveContent(flags, rest);
  const file = flags.file || (flags.text === undefined ? rest[0] : "");
  const encrypt = !!flags.encrypt || flags.visibility === "encrypted";
  let key = "";
  let content = raw;
  if (encrypt) {
    key = flags.key || randomKey();
    if (key.length < 8) throw new CliError("Encryption key must be at least 8 characters.");
    content = await encryptText(raw, key);
  }
  const body = {
    content,
    title: flags.title || (file ? path.basename(file) : undefined),
    language: flags.language || guessLanguage(file) || config.language || "auto",
    expire: flags.expire || config.expire || undefined,
    visibility: encrypt ? "encrypted" : flags.public ? "public" : flags.visibility || config.visibility || undefined,
    password: flags.password,
    burn_after_read: !!flags.burn,
    slug: flags.slug,
  };
  const paste = await http(config, "POST", "/api/v1/paste", body);
  remember({ id: paste.id, title: paste.title, delete_token: paste.delete_token, server: config.server, created_at: paste.created_at });
  const link = key && !flags["no-key-in-url"] ? `${paste.url}#key=${encodeURIComponent(key)}` : paste.url;
  if (flags.copy && copyToClipboard(link)) console.error(c.dim("link copied to clipboard"));
  if (flags.quiet && !flags.json) return console.log(link);
  out(flags, { ...paste, share_url: link, key: key || undefined }, () => {
    console.log(c.green("Paste created"));
    row("url", c.bold(link));
    row("raw", paste.raw_url);
    row("id", paste.id);
    row("expires", paste.expires_at || "never");
    row("token", paste.delete_token);
    if (key) row("key", key);
    console.log(c.dim("The delete token is saved to ~/.config/pastenexus/history.json"));
  });
}

async function fetchContent(config, flags, target) {
  const meta = await http({ ...config, server: target.server }, "GET", `/api/v1/paste/${encodeURIComponent(target.id)}/meta`);
  const full = await http({ ...config, server: target.server }, "POST", `/api/v1/paste/${encodeURIComponent(target.id)}/view`, { password: flags.password });
  let text = full.content;
  if (meta.encrypted) {
    const key = flags.key || target.key;
    if (!key) throw new CliError("This paste is encrypted. Provide --key or a URL containing #key=…");
    text = await decryptText(full.content, key);
  }
  return { meta: full, text };
}

async function cmdGet(config, flags, rest) {
  const target = parseTarget(rest[0], config);
  const { meta, text } = await fetchContent(config, flags, target);
  if (flags.output) {
    fs.writeFileSync(flags.output, text);
    return out(flags, { saved: flags.output, id: meta.id }, () => console.error(c.green(`Saved to ${flags.output}`)));
  }
  if (flags.json) return console.log(JSON.stringify({ ...meta, content: text }, null, 2));
  if (!flags.raw && tty) {
    console.error(c.dim(`${meta.title || meta.id} · ${meta.language} · ${meta.views} views`));
  }
  process.stdout.write(text.endsWith("\n") ? text : `${text}\n`);
}

async function cmdInfo(config, flags, rest) {
  const target = parseTarget(rest[0], config);
  const meta = await http({ ...config, server: target.server }, "GET", `/api/v1/paste/${encodeURIComponent(target.id)}/meta`);
  out(flags, meta, () => {
    row("id", c.bold(meta.id));
    row("title", meta.title || c.dim("untitled"));
    row("language", meta.language);
    row("visibility", meta.visibility);
    row("size", `${meta.size_bytes} bytes`);
    row("views", meta.views);
    row("created", meta.created_at);
    row("expires", meta.expires_at || "never");
    row("flags", [meta.encrypted && "encrypted", meta.protected && "password", meta.burn_after_read && "burn-after-read"].filter(Boolean).join(", ") || "none");
    if (meta.forked_from) row("fork of", meta.forked_from);
    row("url", meta.url);
  });
}

async function cmdList(config, flags, rest) {
  const params = new URLSearchParams();
  const q = flags.query || rest.join(" ");
  if (q) params.set("q", q);
  if (flags.language) params.set("language", flags.language);
  if (flags.sort) params.set("sort", flags.sort);
  params.set("limit", flags.limit || "20");
  const data = await http(config, "GET", `/api/v1/paste?${params}`);
  out(flags, data, () => {
    listTable(data.items);
    console.log(c.dim(`${data.items.length} of ${data.total}`));
  });
}

async function cmdEdit(config, flags, rest) {
  const target = parseTarget(rest[0], config);
  const token = flags.token || tokenFor(target.id);
  if (!token) throw new CliError("No delete token known for this paste. Pass --token.");
  const body = {};
  if (flags.file || flags.text !== undefined || !process.stdin.isTTY) {
    const raw = flags.text !== undefined ? String(flags.text) : flags.file ? fs.readFileSync(flags.file, "utf8") : await readStdin();
    if (raw) {
      const meta = await http(config, "GET", `/api/v1/paste/${encodeURIComponent(target.id)}/meta`);
      if (meta.encrypted) {
        const key = flags.key || target.key;
        if (!key) throw new CliError("Encrypted paste: provide --key.");
        body.content = await encryptText(raw, key);
      } else {
        body.content = raw;
      }
    }
  }
  if (flags.title !== undefined) body.title = flags.title;
  if (flags.language) body.language = flags.language;
  if (flags.expire) body.expire = flags.expire;
  if (!Object.keys(body).length) throw new CliError("Nothing to change. Pass --file, --text, --title, --language or --expire.");
  const meta = await http(config, "PUT", `/api/v1/paste/${encodeURIComponent(target.id)}`, { ...body, delete_token: token });
  out(flags, meta, () => console.log(c.green(`Updated ${meta.id}`) + c.dim(` (${meta.size_bytes} bytes)`)));
}

async function cmdFork(config, flags, rest) {
  const target = parseTarget(rest[0], config);
  const paste = await http(config, "POST", `/api/v1/paste/${encodeURIComponent(target.id)}/fork`, {
    title: flags.title, expire: flags.expire, visibility: flags.visibility, password: flags.password, slug: flags.slug,
  });
  remember({ id: paste.id, title: paste.title, delete_token: paste.delete_token, server: config.server, created_at: paste.created_at });
  out(flags, paste, () => {
    console.log(c.green("Forked"));
    row("url", c.bold(paste.url));
    row("token", paste.delete_token);
  });
}

async function cmdDelete(config, flags, rest) {
  const target = parseTarget(rest[0], config);
  const token = flags.token || tokenFor(target.id);
  if (!token) throw new CliError("No delete token known for this paste. Pass --token.");
  await http(config, "DELETE", `/api/v1/paste/${encodeURIComponent(target.id)}`, { delete_token: token });
  forget(target.id);
  out(flags, { deleted: true, id: target.id }, () => console.log(c.green(`Deleted ${target.id}`)));
}

async function cmdRevisions(config, flags, rest) {
  const target = parseTarget(rest[0], config);
  const token = flags.token || tokenFor(target.id);
  if (!token) throw new CliError("No delete token known for this paste. Pass --token.");
  if (rest[1]) {
    const rev = await http(config, "GET", `/api/v1/paste/${encodeURIComponent(target.id)}/revisions/${encodeURIComponent(rest[1])}`, undefined, { "X-Delete-Token": token });
    return flags.json ? console.log(JSON.stringify(rev, null, 2)) : process.stdout.write(rev.content.endsWith("\n") ? rev.content : `${rev.content}\n`);
  }
  const revs = await http(config, "GET", `/api/v1/paste/${encodeURIComponent(target.id)}/revisions`, undefined, { "X-Delete-Token": token });
  out(flags, revs, () => {
    if (!revs.length) return console.log(c.dim("No revisions."));
    for (const r of revs) console.log(`${c.cyan(String(r.revision).padEnd(6))} ${r.created_at}  ${String(r.size_bytes).padStart(8)}B  ${r.language}`);
  });
}

async function cmdImport(config, flags, rest) {
  if (!rest[0]) throw new CliError("Provide a pastebin.com URL or id.");
  const paste = await http(config, "POST", "/api/v1/paste/import", { source: rest[0], visibility: flags.visibility, expire: flags.expire });
  remember({ id: paste.id, title: paste.title, delete_token: paste.delete_token, server: config.server, created_at: paste.created_at });
  out(flags, paste, () => {
    console.log(c.green("Imported"));
    row("url", c.bold(paste.url));
  });
}

async function cmdHistory(config, flags) {
  const list = history();
  out(flags, list, () => {
    if (!list.length) return console.log(c.dim("No pastes created from this machine yet."));
    for (const e of list) console.log(`${c.cyan(e.id.padEnd(12))} ${c.dim((e.created_at || "").slice(0, 19))}  ${e.title || c.dim("untitled")}  ${c.dim(e.server || "")}`);
  });
}

async function cmdStatus(config, flags) {
  const data = await http(config, "GET", "/api/v1/system/status");
  out(flags, data, () => {
    row("server", config.server);
    row("version", data.version);
    row("pastes", data.total_pastes);
    row("storage", `${data.total_bytes} bytes`);
    row("views", data.total_views);
    row("public", data.public_pastes);
    row("encrypted", data.encrypted_pastes);
    row("api key", data.create_requires_api_key ? "required to create" : "optional");
    row("bridge", data.pastebin_bridge ? "configured" : "needs a dev key");
  });
}

async function cmdLangs(config, flags) {
  const data = await http(config, "GET", "/api/v1/languages");
  out(flags, data, () => console.log(data.languages.map((l) => l.id).join("  ")));
}

async function cmdDetect(config, flags, rest) {
  const content = await resolveContent(flags, rest);
  const data = await http(config, "POST", "/api/v1/detect", { content });
  out(flags, data, () => console.log(data.language));
}

function bridgeHeaders(config, flags) {
  const dev = flags["dev-key"] || config.devKey;
  const h = {};
  if (dev) h["X-Pastebin-Dev-Key"] = dev;
  if (config.userKey) h["X-Pastebin-User-Key"] = config.userKey;
  return h;
}

async function cmdBridge(config, flags, rest) {
  const [sub, ...args] = rest;
  const base = "/api/v1/bridge/pastebin";
  const headers = bridgeHeaders(config, flags);
  if (sub === "paste") {
    const content = await resolveContent(flags, args);
    const res = await http(config, "POST", `${base}/paste`, { content, title: flags.title, language: flags.language, visibility: flags.visibility, expire: flags.expire }, headers);
    return out(flags, res, () => console.log(c.bold(res.url)));
  }
  if (sub === "raw") {
    const id = parseTarget(args[0], config).id;
    return process.stdout.write(await http(config, "GET", `${base}/raw/${encodeURIComponent(id)}`, undefined, headers));
  }
  if (sub === "trends") {
    const items = await http(config, "GET", `${base}/trends`, undefined, headers);
    return out(flags, items, () => items.forEach((i) => console.log(`${c.cyan(i.id.padEnd(10))} ${String(i.views ?? "").padStart(7)}v  ${i.title || c.dim("untitled")}`)));
  }
  if (sub === "login") {
    const username = args[0] || flags.user;
    const password = flags.password || args[1];
    if (!username || !password) throw new CliError("Usage: pastenexus bridge login <username> --password <password>");
    const res = await http(config, "POST", `${base}/login`, { username, password }, headers);
    saveConfigKey("userKey", res.user_key);
    return console.log(c.green(`Signed in as ${username}`));
  }
  if (sub === "logout") {
    saveConfigKey("userKey", "");
    return console.log(c.green("Signed out"));
  }
  if (sub === "pastes") {
    const items = await http(config, "POST", `${base}/pastes`, { limit: flags.limit ? Number(flags.limit) : 50 }, headers);
    return out(flags, items, () => items.forEach((i) => console.log(`${c.cyan(i.id.padEnd(10))} ${(i.format || "").padEnd(10)} ${i.title || c.dim("untitled")}`)));
  }
  if (sub === "user") {
    const info = await http(config, "POST", `${base}/user`, {}, headers);
    return out(flags, info, () => Object.entries(info).forEach(([k, v]) => row(k, v ?? "")));
  }
  if (sub === "delete") {
    const id = parseTarget(args[0], config).id;
    await http(config, "POST", `${base}/delete`, { id }, headers);
    return console.log(c.green(`Deleted ${id} on pastebin.com`));
  }
  throw new CliError("Usage: pastenexus bridge <paste|raw|trends|login|logout|pastes|user|delete>");
}

function cmdConfig(config, flags, rest) {
  const [action, key, ...valueParts] = rest;
  const allowed = ["server", "apiKey", "devKey", "expire", "language", "visibility"];
  const aliases = { "api-key": "apiKey", "dev-key": "devKey" };
  const name = aliases[key] || key;
  if (action === "path") return console.log(CONFIG_FILE);
  if (action === "list" || !action) {
    const cfg = loadConfig();
    for (const k of allowed) row(k, k === "apiKey" || k === "devKey" ? (cfg[k] ? "********" : c.dim("unset")) : cfg[k] || c.dim("unset"));
    return;
  }
  if (action === "get") {
    if (!allowed.includes(name)) throw new CliError(`Unknown key. Use one of: ${allowed.join(", ")}`);
    return console.log(loadConfig()[name] || "");
  }
  if (action === "set" || action === "unset") {
    if (!allowed.includes(name)) throw new CliError(`Unknown key. Use one of: ${allowed.join(", ")}`);
    saveConfigKey(name, action === "unset" ? "" : valueParts.join(" "));
    return console.log(c.green(`${name} ${action === "unset" ? "cleared" : "saved"}`));
  }
  throw new CliError("Usage: pastenexus config <list|get|set|unset|path> [key] [value]");
}

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function readBlock(rl) {
  console.log(c.dim("Enter your text. Finish with a single '.' on its own line."));
  const lines = [];
  for (;;) {
    const line = await ask(rl, "");
    if (line === ".") break;
    lines.push(line);
  }
  return lines.join("\n");
}

async function cmdUi(config) {
  if (!process.stdin.isTTY) throw new CliError("The interactive UI needs a terminal.");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const banner = () => {
    console.log("");
    console.log(c.bold(c.cyan("  PasteNexus")) + c.dim(`  v${VERSION}  ${config.server}`));
    console.log(c.dim("  ─────────────────────────────────────────"));
    console.log(`  ${c.bold("1")} New paste      ${c.bold("2")} Open paste     ${c.bold("3")} Recent public`);
    console.log(`  ${c.bold("4")} Search          ${c.bold("5")} My history      ${c.bold("6")} Server status`);
    console.log(`  ${c.bold("7")} Delete paste    ${c.bold("8")} Settings        ${c.bold("q")} Quit`);
  };
  for (;;) {
    banner();
    const choice = (await ask(rl, c.cyan("\n  > "))).trim().toLowerCase();
    try {
      if (choice === "q" || choice === "quit" || choice === "exit") break;
      if (choice === "1") {
        const text = await readBlock(rl);
        if (!text.trim()) {
          console.log(c.yellow("Empty paste skipped."));
          continue;
        }
        const title = (await ask(rl, "  Title (optional): ")).trim();
        const expire = (await ask(rl, "  Expires [10m,1h,1d,1w,2w,1m,6m,1y,never] (1w): ")).trim() || "1w";
        const vis = (await ask(rl, "  Visibility [unlisted/public/encrypted] (unlisted): ")).trim() || "unlisted";
        const burn = /^y/i.test((await ask(rl, "  Burn after read? [y/N]: ")).trim());
        await cmdNew(config, { text, title: title || undefined, expire, visibility: vis === "encrypted" ? undefined : vis, encrypt: vis === "encrypted", burn }, []);
      } else if (choice === "2") {
        const id = (await ask(rl, "  Paste id or URL: ")).trim();
        const target = parseTarget(id, config);
        const key = target.key || (await ask(rl, "  Key or password (enter to skip): ")).trim();
        const { meta, text } = await fetchContent(config, { key, password: key }, target).catch(async (e) => {
          if (/password/i.test(e.message) && key) return fetchContent(config, { password: key }, target);
          throw e;
        });
        console.log(c.dim(`\n  ${meta.title || meta.id} · ${meta.language} · ${meta.views} views\n`));
        console.log(text);
      } else if (choice === "3") {
        await cmdList(config, { limit: "15" }, []);
      } else if (choice === "4") {
        const q = (await ask(rl, "  Search: ")).trim();
        await cmdList(config, { query: q, limit: "15" }, []);
      } else if (choice === "5") {
        await cmdHistory(config, {});
      } else if (choice === "6") {
        await cmdStatus(config, {});
      } else if (choice === "7") {
        const id = (await ask(rl, "  Paste id to delete: ")).trim();
        await cmdDelete(config, {}, [id]);
      } else if (choice === "8") {
        const server = (await ask(rl, `  Server URL (${config.server}): `)).trim();
        if (server) {
          saveConfigKey("server", server);
          config.server = server;
        }
        const key = (await ask(rl, "  API key (enter to keep): ")).trim();
        if (key) {
          saveConfigKey("apiKey", key);
          config.apiKey = key;
        }
        console.log(c.green("Saved"));
      } else {
        console.log(c.yellow("Unknown option."));
      }
    } catch (e) {
      console.log(c.red(e.message));
    }
  }
  rl.close();
}

function cmdCompletion(shell) {
  const commands = "new get raw info list search edit fork delete revisions import history status langs detect bridge config ui completion help version";
  if (shell === "zsh") return console.log(`#compdef pastenexus\n_arguments '1: :(${commands})'`);
  console.log(`_pastenexus() { COMPREPLY=( $(compgen -W "${commands}" -- "\${COMP_WORDS[COMP_CWORD]}") ); }\ncomplete -F _pastenexus pastenexus`);
}

function help() {
  const lines = [
    `${c.bold("pastenexus")} ${c.dim(`v${VERSION}`)}  create, read and manage pastes from the terminal`,
    "",
    c.bold("Usage"),
    "  pastenexus <command> [options]",
    "  echo 'hello' | pastenexus new",
    "",
    c.bold("Commands"),
    "  new [file]            create a paste from a file, stdin or --text",
    "  get <id|url>          print a paste (decrypts with --key or #key=)",
    "  raw <id|url>          print only the raw body",
    "  info <id|url>         show paste metadata",
    "  list [query]          list or search public pastes",
    "  edit <id>             update content, title, language or expiry",
    "  fork <id|url>         copy a paste into a new one you own",
    "  delete <id>           delete a paste you created",
    "  revisions <id> [n]    list or print earlier revisions",
    "  import <url|id>       import from pastebin.com",
    "  history               pastes created from this machine",
    "  status                server limits and statistics",
    "  langs | detect        languages and language detection",
    "  bridge <sub>          pastebin.com: paste raw trends login pastes user delete",
    "  config <sub>          list get set unset path (server, api-key, dev-key, expire, language, visibility)",
    "  ui                    interactive menu",
    "  completion [shell]    shell completion script (bash or zsh)",
    "",
    c.bold("Options for new"),
    "  -t, --title <text>        -l, --language <id|auto>   -x, --expire <10m|1h|1d|1w|2w|1m|6m|1y|never>",
    "  -v, --visibility <unlisted|public|encrypted>   --public   -p, --password <pw>",
    "  -s, --slug <custom-id>    -b, --burn               -e, --encrypt   -k, --key <key>",
    "  -f, --file <path>         --text <string>          -c, --copy      --no-key-in-url",
    "",
    c.bold("Global"),
    "  -j, --json   -q, --quiet   -o, --output <file>   --token <delete-token>",
    "  env: PASTENEXUS_SERVER, PASTENEXUS_API_KEY, PASTEBIN_DEV_KEY, NO_COLOR",
  ];
  console.log(lines.join("\n"));
}

async function main() {
  const { flags, rest } = parseArgs(process.argv.slice(2));
  const [command, ...args] = rest;
  if (flags.version || command === "version") return console.log(VERSION);
  if (!command && !process.stdin.isTTY) return cmdNew(loadConfig(), flags, []);
  if (!command && process.stdout.isTTY && !flags.help) return cmdUi(loadConfig());
  if (flags.help || command === "help" || !command) return help();

  const config = loadConfig();
  const table = {
    new: cmdNew, paste: cmdNew, create: cmdNew,
    get: cmdGet, show: cmdGet, cat: (cfg, f, r) => cmdGet(cfg, { ...f, raw: true }, r),
    raw: (cfg, f, r) => cmdGet(cfg, { ...f, raw: true }, r),
    info: cmdInfo, list: cmdList, ls: cmdList, search: cmdList,
    edit: cmdEdit, update: cmdEdit, fork: cmdFork, clone: cmdFork,
    delete: cmdDelete, rm: cmdDelete, revisions: cmdRevisions, import: cmdImport,
    history: cmdHistory, status: cmdStatus, health: cmdStatus,
    langs: cmdLangs, languages: cmdLangs, detect: cmdDetect, bridge: cmdBridge,
  };
  if (command === "config") return cmdConfig(config, flags, args);
  if (command === "ui") return cmdUi(config);
  if (command === "completion") return cmdCompletion(args[0]);
  const fn = table[command];
  if (!fn) throw new CliError(`Unknown command "${command}". Run: pastenexus help`);
  return fn(config, flags, args);
}

main().catch((e) => {
  if (e instanceof CliError) console.error(c.red(`error: ${e.message}`));
  else console.error(c.red(`error: ${e.message || e}`));
  process.exit(e.code || 1);
});
