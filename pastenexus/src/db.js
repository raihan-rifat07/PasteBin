"use strict";

const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp" : path.join(__dirname, "..", "data"));
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, "pastenexus.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS pastes (
    id                TEXT PRIMARY KEY,
    title             TEXT,
    content           TEXT NOT NULL,
    language          TEXT NOT NULL DEFAULT 'plaintext',
    visibility        TEXT NOT NULL DEFAULT 'unlisted',
    encrypted         INTEGER NOT NULL DEFAULT 0,
    password_hash     TEXT,
    burn_after_read   INTEGER NOT NULL DEFAULT 0,
    delete_token_hash TEXT NOT NULL,
    views             INTEGER NOT NULL DEFAULT 0,
    size_bytes        INTEGER NOT NULL,
    line_count        INTEGER NOT NULL DEFAULT 0,
    source_url        TEXT,
    forked_from       TEXT,
    created_at        INTEGER NOT NULL,
    updated_at        INTEGER NOT NULL,
    expires_at        INTEGER
  );

  CREATE TABLE IF NOT EXISTS revisions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    paste_id   TEXT NOT NULL REFERENCES pastes(id) ON DELETE CASCADE,
    title      TEXT,
    content    TEXT NOT NULL,
    language   TEXT,
    size_bytes INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_pastes_public_recent ON pastes (visibility, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_pastes_public_views ON pastes (visibility, views DESC);
  CREATE INDEX IF NOT EXISTS idx_pastes_expiry ON pastes (expires_at);
  CREATE INDEX IF NOT EXISTS idx_revisions_paste ON revisions (paste_id, id DESC);
`);

module.exports = db;
