"use strict";

const express = require("express");
const router = express.Router();

const { getStats, MAX_CONTENT_BYTES, MAX_AUTH_BYTES } = require("../paste-service");
const { LANGUAGES, DEFAULT_LANGUAGE, detectLanguage } = require("../languages");
const { respond, respondError, EXPIRE_LABELS, DEFAULT_EXPIRE, VERSION } = require("../helpers");
const { readLimiter } = require("../middleware/rateLimiter");

router.get("/languages", readLimiter, (req, res) => {
  return respond(res, { default: DEFAULT_LANGUAGE, languages: LANGUAGES });
});

router.get("/expiry", readLimiter, (req, res) => {
  return respond(res, {
    default: DEFAULT_EXPIRE,
    presets: Object.entries(EXPIRE_LABELS).map(([value, label]) => ({ value, label })),
  });
});

router.post("/detect", readLimiter, (req, res) => {
  const content = req.body?.content;
  if (typeof content !== "string" || !content.trim()) {
    return respondError(res, 400, "VALIDATION_ERROR", "`content` is required.");
  }
  return respond(res, { language: detectLanguage(content) });
});

router.get("/system/health", (req, res) => {
  return respond(res, { status: "ok", version: VERSION, uptime_seconds: Math.round(process.uptime()) });
});

router.get("/system/status", readLimiter, (req, res) => {
  return respond(res, {
    version: VERSION,
    create_requires_api_key: !!process.env.PASTENEXUS_API_KEY,
    pastebin_bridge: !!process.env.PASTEBIN_DEV_KEY,
    limits: { max_bytes: MAX_CONTENT_BYTES, max_bytes_with_key: MAX_AUTH_BYTES },
    ...getStats(),
  });
});

module.exports = router;
