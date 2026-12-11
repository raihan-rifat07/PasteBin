"use strict";

const express = require("express");
const router = express.Router();

const svc = require("../paste-service");
const { importFromExternal } = require("../import");
const {
  respond, respondError, isValidExpireOption, isValidVisibility, baseUrl,
} = require("../helpers");
const { readLimiter, writeLimiter } = require("../middleware/rateLimiter");
const { requireApiKeyIfConfigured, hasValidKey } = require("../middleware/auth");

function tokenFrom(req) {
  return req.get("X-Delete-Token") || req.body?.delete_token || req.query.delete_token;
}

function mapServiceError(res, e) {
  if (e instanceof svc.ValidationError) return respondError(res, 400, "VALIDATION_ERROR", e.message);
  if (e instanceof svc.NotFoundError) return respondError(res, 404, "NOT_FOUND", e.message);
  if (e instanceof svc.PasswordRequiredError) return respondError(res, 401, "PASSWORD_REQUIRED", e.message);
  if (e instanceof svc.WrongPasswordError) return respondError(res, 403, "WRONG_PASSWORD", e.message);
  if (e instanceof svc.ForbiddenError) return respondError(res, 403, "FORBIDDEN", e.message);
  if (e instanceof svc.ConflictError) return respondError(res, 409, "CONFLICT", e.message);
  if (e instanceof svc.UpstreamError) return respondError(res, 502, "UPSTREAM_ERROR", e.message);
  console.error("[pastebin] unexpected:", e);
  return respondError(res, 500, "INTERNAL_ERROR", "Something went wrong.");
}

function withUrls(req, paste) {
  const base = baseUrl(req);
  return {
    ...paste,
    url: `${base}/p/${paste.id}`,
    raw_url: `${base}/raw/${paste.id}`,
    download_url: `${base}/dl/${paste.id}`,
  };
}

function validateCommon(b) {
  if (!isValidVisibility(b.visibility)) return "`visibility` must be public, unlisted or encrypted.";
  if (!isValidExpireOption(b.expire ?? b.expires_in)) return "`expire` must be one of 5m, 10m, 1h, 1d, 1w, 2w, 1m, 6m, 1y, never.";
  return null;
}

router.post("/", writeLimiter, requireApiKeyIfConfigured, (req, res) => {
  const b = req.body || {};
  const invalid = validateCommon(b);
  if (invalid) return respondError(res, 400, "VALIDATION_ERROR", invalid);

  try {
    const paste = svc.createPaste({
      content: b.content,
      title: b.title,
      language: b.language,
      visibility: b.visibility,
      password: b.password,
      burnAfterRead: !!b.burn_after_read,
      discussion: !!b.discussion,
      attachment: b.attachment,
      expire: b.expire ?? b.expires_in,
      slug: b.slug,
      privileged: hasValidKey(req),
    });
    return respond(res, withUrls(req, paste), 201);
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.post("/import", writeLimiter, requireApiKeyIfConfigured, async (req, res) => {
  const source = (req.body?.source || "").trim();
  if (!source) return respondError(res, 400, "VALIDATION_ERROR", "Provide `source` (a Pastebin URL or ID).");
  const invalid = validateCommon(req.body);
  if (invalid) return respondError(res, 400, "VALIDATION_ERROR", invalid);

  try {
    const paste = await importFromExternal({
      source,
      visibility: req.body?.visibility,
      expire: req.body?.expire,
      privileged: hasValidKey(req),
    });
    return respond(res, withUrls(req, paste), 201);
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.get("/", readLimiter, (req, res) => {
  try {
    const result = svc.listPastes({
      q: req.query.q,
      language: req.query.language,
      sort: req.query.sort,
      limit: req.query.limit,
      offset: req.query.offset,
    });
    return respond(res, { ...result, items: result.items.map((p) => withUrls(req, p)) });
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.get("/:id/meta", readLimiter, (req, res) => {
  try {
    return respond(res, withUrls(req, svc.getPasteMeta(req.params.id)));
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.post("/:id/view", readLimiter, (req, res) => {
  try {
    return respond(res, withUrls(req, svc.viewPaste(req.params.id, { password: req.body?.password })));
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.get("/:id/raw", readLimiter, (req, res) => {
  try {
    const paste = svc.getRawPaste(req.params.id);
    res.type("text/plain; charset=utf-8");
    return res.send(paste.content);
  } catch (e) {
    if (e instanceof svc.PasswordRequiredError) {
      return respondError(res, 401, "PASSWORD_REQUIRED", "Password-protected pastes can't be fetched raw - use the view endpoint.");
    }
    return mapServiceError(res, e);
  }
});

router.put("/:id", writeLimiter, (req, res) => {
  const b = req.body || {};
  if (b.expire !== undefined && !isValidExpireOption(b.expire)) {
    return respondError(res, 400, "VALIDATION_ERROR", "`expire` must be one of 5m, 10m, 1h, 1d, 1w, 2w, 1m, 6m, 1y, never.");
  }
  try {
    const paste = svc.updatePaste(
      req.params.id,
      tokenFrom(req),
      { content: b.content, title: b.title, language: b.language, expire: b.expire },
      hasValidKey(req),
    );
    return respond(res, withUrls(req, paste));
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.post("/:id/fork", writeLimiter, requireApiKeyIfConfigured, (req, res) => {
  const b = req.body || {};
  const invalid = validateCommon(b);
  if (invalid) return respondError(res, 400, "VALIDATION_ERROR", invalid);
  try {
    const paste = svc.forkPaste(req.params.id, {
      password: b.password,
      title: b.title,
      visibility: b.visibility,
      expire: b.expire,
      slug: b.slug,
      privileged: hasValidKey(req),
    });
    return respond(res, withUrls(req, paste), 201);
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.get("/:id/revisions", readLimiter, (req, res) => {
  try {
    return respond(res, svc.listRevisions(req.params.id, tokenFrom(req)));
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.get("/:id/revisions/:rev", readLimiter, (req, res) => {
  try {
    return respond(res, svc.getRevision(req.params.id, req.params.rev, tokenFrom(req)));
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.delete("/:id", readLimiter, (req, res) => {
  try {
    svc.deletePaste(req.params.id, tokenFrom(req));
    return respond(res, { deleted: true });
  } catch (e) {
    return mapServiceError(res, e);
  }
});

function passwordFrom(req) {
  return req.get("X-Paste-Password") || req.body?.password || req.query.password;
}

router.get("/:id/comments", readLimiter, (req, res) => {
  try {
    return respond(res, svc.listComments(req.params.id, { password: passwordFrom(req) }));
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.post("/:id/comments", writeLimiter, (req, res) => {
  try {
    const comment = svc.addComment(req.params.id, { content: req.body?.content, password: passwordFrom(req) });
    return respond(res, comment, 201);
  } catch (e) {
    return mapServiceError(res, e);
  }
});

router.get("/:id/attachment", readLimiter, (req, res) => {
  try {
    const att = svc.getAttachment(req.params.id, { password: passwordFrom(req) });
    res.type(att.mime || "application/octet-stream");
    if (att.filename) {
      res.set("Content-Disposition", `attachment; filename="${att.filename.replace(/[^\w.\- ]+/g, "_")}"`);
    }
    return res.send(att.data);
  } catch (e) {
    return mapServiceError(res, e);
  }
});

module.exports = router;
module.exports.mapServiceError = mapServiceError;
