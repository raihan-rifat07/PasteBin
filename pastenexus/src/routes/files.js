"use strict";

const express = require("express");
const router = express.Router();

const svc = require("../paste-service");
const { readLimiter } = require("../middleware/rateLimiter");
const { mapServiceError } = require("./paste");
const { respondError } = require("../helpers");

const EXTENSIONS = {
  markdown: "md", plaintext: "txt", javascript: "js", typescript: "ts", python: "py", ruby: "rb", bash: "sh",
  shell: "sh", csharp: "cs", cpp: "cpp", rust: "rs", kotlin: "kt", html: "html", yaml: "yml", powershell: "ps1",
  dockerfile: "Dockerfile", makefile: "Makefile",
};

function fileName(paste) {
  const ext = EXTENSIONS[paste.language] || paste.language;
  const base = (paste.title || paste.id).replace(/[^\w.\- ]+/g, "_").slice(0, 80);
  return paste.encrypted ? `${base}.encrypted.txt` : `${base}.${ext}`;
}

function handler(download) {
  return (req, res) => {
    try {
      const paste = svc.getRawPaste(req.params.id);
      res.type("text/plain; charset=utf-8");
      if (download) res.set("Content-Disposition", `attachment; filename="${fileName(paste)}"`);
      return res.send(paste.content);
    } catch (e) {
      if (e instanceof svc.PasswordRequiredError) {
        return respondError(res, 401, "PASSWORD_REQUIRED", "Password-protected pastes can't be fetched raw.");
      }
      return mapServiceError(res, e);
    }
  };
}

router.get("/raw/:id", readLimiter, handler(false));
router.get("/dl/:id", readLimiter, handler(true));
router.get("/p/:id/raw", readLimiter, handler(false));
router.get("/p/:id/download", readLimiter, handler(true));

module.exports = router;
