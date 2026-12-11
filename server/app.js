"use strict";

const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const compression = require("compression");

const pasteRoutes = require("./routes/paste");
const fileRoutes = require("./routes/files");
const metaRoutes = require("./routes/meta");
const bridgeRoutes = require("./routes/bridge");
const { respond, respondError, VERSION } = require("./helpers");
const { securityHeaders } = require("./middleware/auth");

// Production serves the Vite build from dist/ (npm run build). The public/
// folder only holds static assets Vite copies into dist (favicon, vendor).
const DIST_DIR = path.join(__dirname, "..", "dist");
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const STATIC_DIR = fs.existsSync(path.join(DIST_DIR, "index.html")) ? DIST_DIR : PUBLIC_DIR;
const INDEX_FILE = path.join(STATIC_DIR, "index.html");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(securityHeaders);
app.use(cors());
app.use(compression());
app.use(express.json({ limit: "15mb" }));
app.use(express.static(STATIC_DIR, { index: false, maxAge: "1h" }));

app.get("/api/v1", (req, res) => {
  return respond(res, {
    name: "PasteBin API",
    version: VERSION,
    endpoints: [
      "POST   /api/v1/paste                       { content, title?, language?, visibility?, password?, burn_after_read?, discussion?, attachment?, expire?, slug? }",
      "POST   /api/v1/paste/import                { source, visibility?, expire? }",
      "GET    /api/v1/paste?q=&language=&sort=&limit=&offset=",
      "GET    /api/v1/paste/:id/meta",
      "POST   /api/v1/paste/:id/view              { password? }",
      "GET    /api/v1/paste/:id/raw",
      "GET    /api/v1/paste/:id/comments          X-Paste-Password?",
      "POST   /api/v1/paste/:id/comments          { content, password? }",
      "GET    /api/v1/paste/:id/attachment        X-Paste-Password?",
      "PUT    /api/v1/paste/:id                   { delete_token, content?, title?, language?, expire? }",
      "POST   /api/v1/paste/:id/fork              { password?, title?, visibility?, expire?, slug? }",
      "GET    /api/v1/paste/:id/revisions         X-Delete-Token",
      "GET    /api/v1/paste/:id/revisions/:rev    X-Delete-Token",
      "DELETE /api/v1/paste/:id                   { delete_token }",
      "GET    /api/v1/languages",
      "GET    /api/v1/expiry",
      "POST   /api/v1/detect                      { content }",
      "GET    /api/v1/system/health",
      "GET    /api/v1/system/status",
      "POST   /api/v1/bridge/pastebin/paste       { content, title?, language?, visibility?, expire? }",
      "GET    /api/v1/bridge/pastebin/raw/:id",
      "GET    /api/v1/bridge/pastebin/trends",
      "POST   /api/v1/bridge/pastebin/login       { username, password }",
      "POST   /api/v1/bridge/pastebin/pastes      { user_key, limit? }",
      "POST   /api/v1/bridge/pastebin/user        { user_key }",
      "POST   /api/v1/bridge/pastebin/delete      { user_key, id }",
      "GET    /raw/:id",
      "GET    /dl/:id",
    ],
  });
});

app.use("/api/v1/paste", pasteRoutes);
app.use("/api/v1/bridge/pastebin", bridgeRoutes);
app.use("/api/v1", metaRoutes);
app.use(fileRoutes);

app.use("/api", (req, res) => respondError(res, 404, "NOT_FOUND", "No such endpoint."));

app.get("*", (req, res) => {
  if (!fs.existsSync(INDEX_FILE)) {
    return res.status(503).type("text/plain").send("Frontend not built. Run: npm run build");
  }
  return res.sendFile(INDEX_FILE);
});

app.use((err, req, res, next) => {
  if (err && err.type === "entity.too.large") return respondError(res, 413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  if (err && err.type === "entity.parse.failed") return respondError(res, 400, "BAD_JSON", "Request body is not valid JSON.");
  console.error("[pastebin] unhandled error:", err);
  return respondError(res, 500, "INTERNAL_ERROR", "Something went wrong.");
});

module.exports = app;
