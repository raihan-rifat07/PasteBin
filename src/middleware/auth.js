"use strict";

const { respondError, safeEqual } = require("../helpers");

function configuredKey() {
  return process.env.PASTEBIN_API_KEY || "";
}

function hasValidKey(req) {
  const required = configuredKey();
  if (!required) return false;
  const given = req.get("X-API-Key");
  return !!given && safeEqual(given, required);
}

function requireApiKeyIfConfigured(req, res, next) {
  const required = configuredKey();
  if (!required) return next();
  if (!hasValidKey(req)) return respondError(res, 401, "UNAUTHORIZED", "Missing or invalid API key.");
  return next();
}

function securityHeaders(req, res, next) {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "SAMEORIGIN",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self' https://esm.sh https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://esm.sh https://cdn.jsdelivr.net",
      "frame-src 'self' data:",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
    ].join("; "),
  });
  next();
}

module.exports = { hasValidKey, requireApiKeyIfConfigured, securityHeaders };
