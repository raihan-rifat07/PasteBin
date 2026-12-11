"use strict";

const app = require("./server/app");
const { sweepExpired } = require("./server/paste-service");

const PORT = process.env.PORT || 3000;
const SWEEP_INTERVAL_MS = 15 * 60 * 1000;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[pastebin] listening on :${PORT}`);
  });
}

setInterval(() => {
  try {
    const removed = sweepExpired();
    if (removed > 0) console.log(`[pastebin] swept ${removed} expired paste(s)`);
  } catch (e) {
    console.error("[pastebin] sweep failed:", e.message);
  }
}, SWEEP_INTERVAL_MS).unref();
