"use strict";

const crypto = require("crypto");

const VERSION = "2.0.0";
const ENCRYPTED_PREFIX = "paste-encrypted:v1:";
const RESERVED_SLUGS = new Set(["api", "raw", "dl", "p", "css", "js", "vendor", "assets", "account", "docs", "static", "favicon", "index", "new", "health"]);

function rid() {
  return crypto.randomBytes(8).toString("hex");
}

function meta(extra) {
  return { request_id: rid(), timestamp: new Date().toISOString(), version: VERSION, ...extra };
}

function respond(res, data, status) {
  return res.status(status || 200).json({ success: true, data, meta: meta() });
}

function respondError(res, status, code, message, details) {
  return res.status(status).json({
    success: false,
    error: { code, message, details: details || null },
    meta: meta(),
  });
}

function genId(bytes = 6) {
  return crypto.randomBytes(bytes).toString("base64url");
}

function genToken(bytes = 20) {
  return crypto.randomBytes(bytes).toString("hex");
}

function hashSecret(secret) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(secret), salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

function verifySecret(secret, stored) {
  if (!stored || typeof stored !== "string" || secret === undefined || secret === null) return false;
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  try {
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    const candidate = crypto.scryptSync(String(secret), salt, expected.length);
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const MIN = 60 * 1000;
const EXPIRE_MS = {
  "5m": 5 * MIN,
  "10m": 10 * MIN,
  "1h": 60 * MIN,
  "1d": 24 * 60 * MIN,
  "1w": 7 * 24 * 60 * MIN,
  "2w": 14 * 24 * 60 * MIN,
  "1m": 30 * 24 * 60 * MIN,
  "6m": 180 * 24 * 60 * MIN,
  "1y": 365 * 24 * 60 * MIN,
  never: null,
};
const EXPIRE_LABELS = {
  "5m": "5 minutes",
  "10m": "10 minutes",
  "1h": "1 hour",
  "1d": "1 day",
  "1w": "1 week",
  "2w": "2 weeks",
  "1m": "1 month",
  "6m": "6 months",
  "1y": "1 year",
  never: "Never",
};
const DEFAULT_EXPIRE = "1w";

function normalizeExpire(option) {
  if (option === undefined || option === null || option === "") return undefined;
  if (typeof option === "number" && Number.isFinite(option) && option > 0) return Math.round(option);
  const key = String(option).toLowerCase();
  return Object.prototype.hasOwnProperty.call(EXPIRE_MS, key) ? key : null;
}

function calcExpiresAt(option, now = Date.now()) {
  const normalized = normalizeExpire(option);
  if (typeof normalized === "number") return now + normalized * 1000;
  const key = normalized === undefined || normalized === null ? DEFAULT_EXPIRE : normalized;
  const ms = EXPIRE_MS[key];
  return ms === null ? null : now + ms;
}

function isValidExpireOption(option) {
  return normalizeExpire(option) !== null;
}

function isValidVisibility(v) {
  return v === undefined || v === "public" || v === "unlisted" || v === "encrypted";
}

function isValidSlug(slug) {
  return typeof slug === "string" && /^[a-zA-Z0-9_-]{3,40}$/.test(slug) && !RESERVED_SLUGS.has(slug.toLowerCase());
}

const ID_RE = /^[a-zA-Z0-9]{1,20}$/;

function parseExternalPasteId(input) {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (ID_RE.test(trimmed)) return trimmed;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withScheme);
    if (!/(^|\.)pastebin\.com$/i.test(u.hostname)) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    return last && ID_RE.test(last) ? last : null;
  } catch {
    return null;
  }
}

function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, (c) => `\\${c}`);
}

function baseUrl(req) {
  return `${req.protocol}://${req.get("host")}`;
}

module.exports = {
  VERSION, ENCRYPTED_PREFIX,
  respond, respondError, meta,
  genId, genToken, hashSecret, verifySecret, safeEqual,
  calcExpiresAt, normalizeExpire, isValidExpireOption, isValidVisibility, isValidSlug,
  EXPIRE_MS, EXPIRE_LABELS, DEFAULT_EXPIRE,
  parseExternalPasteId, escapeLike, baseUrl,
};
