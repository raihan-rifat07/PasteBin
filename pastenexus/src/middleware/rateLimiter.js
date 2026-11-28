"use strict";

const rateLimit = require("express-rate-limit");
const { respondError } = require("../helpers");

function reject(status, code, message) {
  return (req, res) => respondError(res, status, code, message);
}

const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.RATE_READ_PER_MIN) || 240,
  standardHeaders: true,
  legacyHeaders: false,
  handler: reject(429, "RATE_LIMITED", "Too many requests. Try again in a moment."),
});

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.RATE_WRITE_PER_MIN) || 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: reject(429, "RATE_LIMITED", "Too many writes. Try again in a moment."),
});

const bridgeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.RATE_BRIDGE_PER_MIN) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: reject(429, "RATE_LIMITED", "Too many bridge requests. Try again in a moment."),
});

module.exports = { readLimiter, writeLimiter, bridgeLimiter };
