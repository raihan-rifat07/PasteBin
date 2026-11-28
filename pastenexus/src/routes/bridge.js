"use strict";

const express = require("express");
const router = express.Router();

const bridge = require("../bridge/pastebin-com");
const { respond, respondError } = require("../helpers");
const { bridgeLimiter } = require("../middleware/rateLimiter");

function devKey(req) {
  return req.get("X-Pastebin-Dev-Key") || req.body?.dev_key || process.env.PASTEBIN_DEV_KEY || "";
}

function userKey(req) {
  return req.get("X-Pastebin-User-Key") || req.body?.user_key || req.query.user_key || "";
}

function wrap(fn) {
  return async (req, res) => {
    try {
      return await fn(req, res);
    } catch (e) {
      if (e instanceof bridge.BridgeError) {
        const code = e.status === 404 ? "NOT_FOUND" : e.status === 400 ? "BRIDGE_REJECTED" : "BRIDGE_UNAVAILABLE";
        return respondError(res, e.status, code, e.message);
      }
      console.error("[pastenexus] bridge error:", e);
      return respondError(res, 500, "INTERNAL_ERROR", "Something went wrong.");
    }
  };
}

router.use(bridgeLimiter);

router.get("/formats", (req, res) => respond(res, { formats: bridge.FORMATS }));

router.post("/paste", wrap(async (req, res) => {
  const b = req.body || {};
  const result = await bridge.createPaste({
    devKey: devKey(req),
    userKey: userKey(req),
    content: b.content,
    title: b.title,
    language: b.language,
    visibility: b.visibility,
    expire: b.expire,
  });
  return respond(res, result, 201);
}));

router.get("/raw/:id", wrap(async (req, res) => {
  const text = await bridge.rawPaste({ devKey: devKey(req), userKey: userKey(req), id: req.params.id });
  res.type("text/plain; charset=utf-8");
  return res.send(text);
}));

router.get("/trends", wrap(async (req, res) => {
  return respond(res, await bridge.trends({ devKey: devKey(req) }));
}));

router.post("/login", wrap(async (req, res) => {
  return respond(res, await bridge.login({
    devKey: devKey(req),
    username: req.body?.username,
    password: req.body?.password,
  }));
}));

router.post("/pastes", wrap(async (req, res) => {
  return respond(res, await bridge.listUserPastes({
    devKey: devKey(req),
    userKey: userKey(req),
    limit: req.body?.limit,
  }));
}));

router.post("/user", wrap(async (req, res) => {
  return respond(res, await bridge.userInfo({ devKey: devKey(req), userKey: userKey(req) }));
}));

router.post("/delete", wrap(async (req, res) => {
  return respond(res, await bridge.deletePaste({
    devKey: devKey(req),
    userKey: userKey(req),
    id: req.body?.id,
  }));
}));

module.exports = router;
