"use strict";

const db = require("./db");
const {
  genId, genToken, hashSecret, verifySecret, calcExpiresAt, isValidSlug, escapeLike, ENCRYPTED_PREFIX,
} = require("./helpers");
const { DEFAULT_LANGUAGE, normalizeLanguage, detectLanguage } = require("./languages");

const MAX_CONTENT_BYTES = Number(process.env.MAX_PASTE_BYTES) || 1024 * 1024;
const MAX_AUTH_BYTES = Number(process.env.MAX_AUTH_PASTE_BYTES) || 5 * 1024 * 1024;
const MAX_REVISIONS = 50;
const MAX_ATTACHMENT_BYTES = Number(process.env.MAX_ATTACHMENT_BYTES) || 10 * 1024 * 1024;
const MAX_COMMENT_BYTES = 64 * 1024;

class ValidationError extends Error {
  constructor(message) { super(message); this.name = "ValidationError"; }
}
class NotFoundError extends Error {
  constructor() { super("Paste not found, expired, or removed."); this.name = "NotFoundError"; }
}
class PasswordRequiredError extends Error {
  constructor() { super("This paste is password-protected."); this.name = "PasswordRequiredError"; }
}
class WrongPasswordError extends Error {
  constructor() { super("Incorrect password."); this.name = "WrongPasswordError"; }
}
class ForbiddenError extends Error {
  constructor(message) { super(message || "Invalid delete token."); this.name = "ForbiddenError"; }
}
class UpstreamError extends Error {
  constructor(message) { super(message); this.name = "UpstreamError"; }
}
class ConflictError extends Error {
  constructor(message) { super(message); this.name = "ConflictError"; }
}

const stmts = {
  insert: db.prepare(`
    INSERT INTO pastes
      (id, title, content, language, visibility, encrypted, password_hash, burn_after_read, discussion,
       delete_token_hash, views, size_bytes, line_count, source_url, forked_from, created_at, updated_at, expires_at)
    VALUES
      (@id, @title, @content, @language, @visibility, @encrypted, @password_hash, @burn_after_read, @discussion,
       @delete_token_hash, 0, @size_bytes, @line_count, @source_url, @forked_from, @created_at, @updated_at, @expires_at)
  `),
  getById: db.prepare(`SELECT * FROM pastes WHERE id = ?`),
  incrementViews: db.prepare(`UPDATE pastes SET views = views + 1 WHERE id = ?`),
  deleteById: db.prepare(`DELETE FROM pastes WHERE id = ?`),
  deleteExpired: db.prepare(`DELETE FROM pastes WHERE expires_at IS NOT NULL AND expires_at < ?`),
  update: db.prepare(`
    UPDATE pastes SET title = @title, content = @content, language = @language, size_bytes = @size_bytes,
      line_count = @line_count, expires_at = @expires_at, updated_at = @updated_at WHERE id = @id
  `),
  addRevision: db.prepare(`
    INSERT INTO revisions (paste_id, title, content, language, size_bytes, created_at)
    VALUES (@paste_id, @title, @content, @language, @size_bytes, @created_at)
  `),
  trimRevisions: db.prepare(`
    DELETE FROM revisions WHERE paste_id = ? AND id NOT IN (
      SELECT id FROM revisions WHERE paste_id = ? ORDER BY id DESC LIMIT ${MAX_REVISIONS}
    )
  `),
  listRevisions: db.prepare(`
    SELECT id, title, language, size_bytes, created_at FROM revisions WHERE paste_id = ? ORDER BY id DESC
  `),
  getRevision: db.prepare(`SELECT * FROM revisions WHERE paste_id = ? AND id = ?`),
  totals: db.prepare(`
    SELECT COUNT(*) AS total, COALESCE(SUM(size_bytes), 0) AS bytes, COALESCE(SUM(views), 0) AS views,
      COALESCE(SUM(visibility = 'public'), 0) AS public_count, COALESCE(SUM(encrypted), 0) AS encrypted_count,
      COALESCE(SUM(password_hash IS NOT NULL), 0) AS protected_count
    FROM pastes
  `),
  insertAttachment: db.prepare(`
    INSERT INTO attachments (paste_id, filename, mime, size_bytes, data, created_at)
    VALUES (@paste_id, @filename, @mime, @size_bytes, @data, @created_at)
  `),
  attachmentMeta: db.prepare(`SELECT filename, mime, size_bytes FROM attachments WHERE paste_id = ?`),
  getAttachment: db.prepare(`SELECT filename, mime, size_bytes, data FROM attachments WHERE paste_id = ?`),
  insertComment: db.prepare(`
    INSERT INTO comments (paste_id, content, created_at) VALUES (@paste_id, @content, @created_at)
  `),
  listComments: db.prepare(`SELECT id, content, created_at FROM comments WHERE paste_id = ? ORDER BY id ASC`),
  countComments: db.prepare(`SELECT COUNT(*) AS n FROM comments WHERE paste_id = ?`),
  topLanguages: db.prepare(`
    SELECT language, COUNT(*) AS count FROM pastes GROUP BY language ORDER BY count DESC LIMIT 8
  `),
};

function countLines(text) {
  return text.length === 0 ? 0 : text.split("\n").length;
}

function isExpired(row, now = Date.now()) {
  return row.expires_at !== null && row.expires_at < now;
}

function reapIfExpired(row) {
  if (!row) return null;
  if (isExpired(row)) {
    stmts.deleteById.run(row.id);
    return null;
  }
  return row;
}

function metaExtra(id) {
  const att = stmts.attachmentMeta.get(id);
  return {
    comment_count: stmts.countComments.get(id).n,
    has_attachment: !!att,
    attachment_filename: att ? att.filename : null,
    attachment_mime: att ? att.mime : null,
    attachment_size: att ? att.size_bytes : null,
  };
}

function toPublicMeta(row) {
  return {
    id: row.id,
    title: row.title || null,
    language: row.language,
    visibility: row.visibility,
    encrypted: !!row.encrypted,
    protected: !!row.password_hash,
    burn_after_read: !!row.burn_after_read,
    discussion: !!row.discussion,
    ...metaExtra(row.id),
    views: row.views,
    size_bytes: row.size_bytes,
    line_count: row.line_count,
    source_url: row.source_url || null,
    forked_from: row.forked_from || null,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
    expires_at: row.expires_at ? new Date(row.expires_at).toISOString() : null,
  };
}

function resolveLanguage(language, content) {
  if (!language || language === "auto") return detectLanguage(content);
  return normalizeLanguage(language) || DEFAULT_LANGUAGE;
}

function checkContent(content, maxBytes) {
  if (typeof content !== "string" || !content.trim()) throw new ValidationError("`content` is required.");
  const size = Buffer.byteLength(content, "utf8");
  if (size > maxBytes) throw new ValidationError(`Content exceeds the ${Math.round(maxBytes / 1024)}KB limit.`);
  return size;
}

function checkAttachment(attachment, encrypted) {
  if (attachment === undefined || attachment === null) return null;
  if (typeof attachment !== "object" || typeof attachment.data !== "string" || !attachment.data) {
    throw new ValidationError("`attachment.data` must be a base64 string.");
  }
  const data = Buffer.from(attachment.data, "base64");
  if (!data.length) throw new ValidationError("`attachment.data` is not valid base64.");
  if (data.length > MAX_ATTACHMENT_BYTES) {
    throw new ValidationError(`Attachment exceeds the ${Math.round(MAX_ATTACHMENT_BYTES / 1024 / 1024)}MB limit.`);
  }
  // For encrypted pastes the client encrypts the bytes (and embeds the real
  // filename/mime inside the encrypted payload), so both stay null here.
  return {
    filename: encrypted ? null : (attachment.filename ? String(attachment.filename).slice(0, 255) : null),
    mime: encrypted ? null : (attachment.mime ? String(attachment.mime).slice(0, 127) : null),
    size_bytes: data.length,
    data,
  };
}

function createPaste({
  content, title, language, visibility, password, burnAfterRead, discussion, attachment,
  expire, sourceUrl, forkedFrom, slug, privileged,
}) {
  const maxBytes = privileged ? MAX_AUTH_BYTES : MAX_CONTENT_BYTES;
  const size = checkContent(content, maxBytes);

  const encrypted = visibility === "encrypted" || content.startsWith(ENCRYPTED_PREFIX);
  if (visibility === "encrypted" && !content.startsWith(ENCRYPTED_PREFIX)) {
    throw new ValidationError("Encrypted pastes must be encrypted client-side (paste-encrypted:v1 envelope).");
  }
  if (discussion && burnAfterRead) {
    throw new ValidationError("Burn-after-read pastes cannot have an open discussion.");
  }
  const file = checkAttachment(attachment, encrypted);

  let id;
  if (slug !== undefined && slug !== null && slug !== "") {
    if (!isValidSlug(slug)) throw new ValidationError("`slug` must be 3-40 chars of letters, digits, - or _ and not a reserved word.");
    if (stmts.getById.get(slug)) throw new ConflictError("That slug is already taken.");
    id = slug;
  } else {
    id = genId();
    while (stmts.getById.get(id)) id = genId();
  }

  const now = Date.now();
  const deleteToken = genToken();
  const lang = encrypted ? resolveLanguage(language, "") : resolveLanguage(language, content);

  const tx = db.transaction(() => {
    stmts.insert.run({
      id,
      title: title ? String(title).slice(0, 200) : null,
      content,
      language: lang,
      visibility: visibility === "public" ? "public" : visibility === "encrypted" ? "encrypted" : "unlisted",
      encrypted: encrypted ? 1 : 0,
      password_hash: password ? hashSecret(password) : null,
      burn_after_read: burnAfterRead ? 1 : 0,
      discussion: discussion ? 1 : 0,
      delete_token_hash: hashSecret(deleteToken),
      size_bytes: size,
      line_count: encrypted ? 0 : countLines(content),
      source_url: sourceUrl || null,
      forked_from: forkedFrom || null,
      created_at: now,
      updated_at: now,
      expires_at: calcExpiresAt(expire, now),
    });
    if (file) {
      stmts.insertAttachment.run({ paste_id: id, ...file, created_at: now });
    }
  });
  tx();

return { ...toPublicMeta(stmts.getById.get(id)), delete_token: deleteToken };
}

function getPasteMeta(id) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  return toPublicMeta(row);
}

function assertAccess(row, password) {
  if (!row.password_hash) return;
  if (!password) throw new PasswordRequiredError();
  if (!verifySecret(password, row.password_hash)) throw new WrongPasswordError();
}

function viewPaste(id, { password } = {}) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  assertAccess(row, password);

  stmts.incrementViews.run(id);
  const fresh = stmts.getById.get(id);
  if (row.burn_after_read) stmts.deleteById.run(id);

  return { ...toPublicMeta(fresh), content: row.content };
}

function getRawPaste(id) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  if (row.password_hash) throw new PasswordRequiredError();

  stmts.incrementViews.run(id);
  if (row.burn_after_read) stmts.deleteById.run(id);

  return { content: row.content, language: row.language, title: row.title, encrypted: !!row.encrypted, id: row.id };
}

function verifyOwner(row, deleteToken) {
  if (!deleteToken || !verifySecret(deleteToken, row.delete_token_hash)) throw new ForbiddenError();
}

function deletePaste(id, deleteToken) {
  const row = stmts.getById.get(id);
  if (!row) throw new NotFoundError();
  verifyOwner(row, deleteToken);
  stmts.deleteById.run(id);
  return true;
}

function updatePaste(id, deleteToken, fields, privileged) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  verifyOwner(row, deleteToken);

  const next = {
    id,
    title: fields.title !== undefined ? (fields.title ? String(fields.title).slice(0, 200) : null) : row.title,
    content: row.content,
    language: row.language,
    size_bytes: row.size_bytes,
    line_count: row.line_count,
    expires_at: row.expires_at,
    updated_at: Date.now(),
  };

  if (fields.content !== undefined) {
    const size = checkContent(fields.content, privileged ? MAX_AUTH_BYTES : MAX_CONTENT_BYTES);
    if (row.encrypted && !fields.content.startsWith(ENCRYPTED_PREFIX)) {
      throw new ValidationError("This paste is encrypted; updated content must be an encrypted envelope.");
    }
    if (!row.encrypted && fields.content.startsWith(ENCRYPTED_PREFIX)) {
      throw new ValidationError("Cannot convert a plain paste into an encrypted one.");
    }
    next.content = fields.content;
    next.size_bytes = size;
    next.line_count = row.encrypted ? 0 : countLines(fields.content);
  }
  if (fields.language !== undefined) next.language = resolveLanguage(fields.language, next.content);
  if (fields.expire !== undefined) next.expires_at = calcExpiresAt(fields.expire, next.updated_at);

  const tx = db.transaction(() => {
    if (next.content !== row.content || next.title !== row.title || next.language !== row.language) {
      stmts.addRevision.run({
        paste_id: id, title: row.title, content: row.content, language: row.language,
        size_bytes: row.size_bytes, created_at: row.updated_at,
      });
      stmts.trimRevisions.run(id, id);
    }
    stmts.update.run(next);
  });
  tx();

  return toPublicMeta(stmts.getById.get(id));
}

function listRevisions(id, deleteToken) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  verifyOwner(row, deleteToken);
  return stmts.listRevisions.all(id).map((r) => ({
    revision: r.id,
    title: r.title || null,
    language: r.language,
    size_bytes: r.size_bytes,
    created_at: new Date(r.created_at).toISOString(),
  }));
}

function getRevision(id, revisionId, deleteToken) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  verifyOwner(row, deleteToken);
  const rev = stmts.getRevision.get(id, Number(revisionId));
  if (!rev) throw new NotFoundError();
  return {
    revision: rev.id,
    title: rev.title || null,
    language: rev.language,
    size_bytes: rev.size_bytes,
    created_at: new Date(rev.created_at).toISOString(),
    content: rev.content,
  };
}

function forkPaste(id, { password, title, visibility, expire, slug, privileged } = {}) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  assertAccess(row, password);
  if (row.burn_after_read) throw new ValidationError("Burn-after-read pastes cannot be forked.");

  stmts.incrementViews.run(id);
  return createPaste({
    content: row.content,
    title: title || (row.title ? `Fork of ${row.title}` : `Fork of ${row.id}`),
    language: row.language,
    visibility: row.encrypted ? "encrypted" : visibility,
    expire,
    slug,
    forkedFrom: row.id,
    privileged,
  });
}

function listPastes({ q, language, sort, limit, offset } = {}) {
  const capped = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const skip = Math.max(Number(offset) || 0, 0);
  const where = ["visibility = 'public'", "(expires_at IS NULL OR expires_at >= @now)"];
  const params = { now: Date.now(), limit: capped, offset: skip };

  if (language) {
    const lang = normalizeLanguage(language);
    if (lang) {
      where.push("language = @language");
      params.language = lang;
    }
  }
  if (q && String(q).trim()) {
    where.push(`(title LIKE @q ESCAPE '\\' OR (encrypted = 0 AND password_hash IS NULL AND content LIKE @q ESCAPE '\\'))`);
    params.q = `%${escapeLike(String(q).trim().slice(0, 100))}%`;
  }

  const order = sort === "views" ? "views DESC, created_at DESC" : "created_at DESC";
  const sql = `
    SELECT id, title, language, views, size_bytes, line_count, encrypted, password_hash IS NOT NULL AS protected,
           created_at, expires_at
    FROM pastes WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT @limit OFFSET @offset
  `;
  const countSql = `SELECT COUNT(*) AS n FROM pastes WHERE ${where.join(" AND ")}`;
  const { limit: _l, offset: _o, ...countParams } = params;

  const items = db.prepare(sql).all(params).map((row) => ({
    id: row.id,
    title: row.title || null,
    language: row.language,
    views: row.views,
    size_bytes: row.size_bytes,
    line_count: row.line_count,
    encrypted: !!row.encrypted,
    protected: !!row.protected,
    created_at: new Date(row.created_at).toISOString(),
    expires_at: row.expires_at ? new Date(row.expires_at).toISOString() : null,
  }));
  const total = db.prepare(countSql).get(countParams).n;
  return { items, total, limit: capped, offset: skip };
}

function listComments(id, { password } = {}) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  assertAccess(row, password);
  return stmts.listComments.all(id).map((c) => ({
    id: c.id,
    content: c.content,
    created_at: new Date(c.created_at).toISOString(),
  }));
}

function addComment(id, { content, password } = {}) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  assertAccess(row, password);
  if (!row.discussion) throw new ValidationError("Discussion is not enabled for this paste.");
  if (typeof content !== "string" || !content.trim()) throw new ValidationError("`content` is required.");
  if (Buffer.byteLength(content, "utf8") > MAX_COMMENT_BYTES) {
    throw new ValidationError(`Comment exceeds the ${Math.round(MAX_COMMENT_BYTES / 1024)}KB limit.`);
  }
  if (row.encrypted && !content.startsWith(ENCRYPTED_PREFIX)) {
    throw new ValidationError("Comments on encrypted pastes must be encrypted client-side (paste-encrypted:v1 envelope).");
  }
  const now = Date.now();
  const info = stmts.insertComment.run({ paste_id: id, content, created_at: now });
  return { id: Number(info.lastInsertRowid), content, created_at: new Date(now).toISOString() };
}

function getAttachment(id, { password } = {}) {
  const row = reapIfExpired(stmts.getById.get(id));
  if (!row) throw new NotFoundError();
  assertAccess(row, password);
  const att = stmts.getAttachment.get(id);
  if (!att) throw new NotFoundError();
  return { filename: att.filename, mime: att.mime, size_bytes: att.size_bytes, data: att.data, encrypted: !!row.encrypted };
}

function sweepExpired() {
  return stmts.deleteExpired.run(Date.now()).changes;
}

function getStats() {
  const t = stmts.totals.get();
  return {
    total_pastes: t.total,
    total_bytes: t.bytes,
    total_views: t.views,
    public_pastes: t.public_count,
    encrypted_pastes: t.encrypted_count,
    protected_pastes: t.protected_count,
    top_languages: stmts.topLanguages.all(),
  };
}

module.exports = {
  createPaste, getPasteMeta, viewPaste, getRawPaste, deletePaste, updatePaste, forkPaste,
  listComments, addComment, getAttachment,
  listRevisions, getRevision, listPastes, sweepExpired, getStats,
  ValidationError, NotFoundError, PasswordRequiredError, WrongPasswordError, ForbiddenError, ConflictError, UpstreamError,
  MAX_CONTENT_BYTES, MAX_AUTH_BYTES, MAX_ATTACHMENT_BYTES,
};
