<!-- ==================== HEADER ==================== -->

<p align="center">
  <img src="public/favicon.svg" alt="PasteBin logo" width="110">
</p>

<h1 align="center">PasteBin</h1>

<p align="center">
  <strong>Self-hosted paste platform for modern developers.</strong>
</p>

<p align="center">
  Create, manage, secure, discover, and share text-based content — with client-side end-to-end encryption, a REST API, and a CLI.
</p>

<p align="center">
  <a href="https://github.com/raihan-rifat07/PasteBin">
    <img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github" alt="GitHub">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/stars/raihan-rifat07/PasteBin?style=for-the-badge&logo=github&label=Stars" alt="Stars">
  <img src="https://img.shields.io/github/forks/raihan-rifat07/PasteBin?style=for-the-badge&logo=github&label=Forks" alt="Forks">
  <img src="https://img.shields.io/github/issues/raihan-rifat07/PasteBin?style=for-the-badge&label=Issues" alt="Issues">
  <img src="https://img.shields.io/github/last-commit/raihan-rifat07/PasteBin?style=for-the-badge&label=Last Commit" alt="Last Commit">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/Express.js-Backend-000000?style=flat-square&logo=express&logoColor=white" alt="Express.js">
  <img src="https://img.shields.io/badge/SQLite-Database-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/API-REST%20v1-blue?style=flat-square" alt="REST API v1">
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker ready">
  <img src="https://img.shields.io/badge/License-AGPL%20v3-blue.svg?style=flat-square" alt="AGPL-3.0 License">
</p>

<p align="center">
  <a href="#overview">Overview</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#features">Features</a> ·
  <a href="#api-reference">API Reference</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#deployment">Deployment</a>
</p>

> **Live demo:** not linked — the Render service at `pastebin.onrender.com` returned 404 on `/` and `/api/v1/system/health` when checked on 2026-12-05. Self-hosting below always works.

---

## Screenshots

![PasteBin banner](https://raw.githubusercontent.com/raihan-rifat07/PasteBin/main/docs/banner.png)

The banner above (`docs/banner.png`) is the project's hero art. There is no live screenshot endpoint, and the Render demo is currently down (see the note above), so no live site render is embedded here.

---

## Table of Contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Features](#features)
- [API Reference](#api-reference)
- [Command Line Interface](#command-line-interface)
- [External Service Bridge](#external-service-bridge)
- [Architecture](#architecture)
- [Encryption Architecture](#encryption-architecture)
- [Installation](#installation)
- [Deployment](#deployment)
- [Testing](#testing)
- [Environment Configuration](#environment-configuration)
- [Project Structure](#project-structure)
- [Storage and Data Lifecycle](#storage-and-data-lifecycle)
- [Limitations](#limitations)
- [Security Best Practices](#security-best-practices)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**PasteBin** (v2.1.0) is a self-hosted paste management and code-sharing platform built for developers, engineering teams, and infrastructure enthusiasts.

It provides a unified environment for creating, managing, securing, discovering, and sharing text-based content — from simple text snippets to encrypted configuration files. It combines a modern web experience, a developer-friendly REST API, and a standalone command-line interface into one lightweight application.

Unlike hosted paste services, PasteBin gives you control over your application, data, storage, security policies, and deployment infrastructure.

### Project Highlights

| Component | Technology |
|---|---|
| Backend | Node.js 20+ + Express |
| Frontend | React 19 + Vite + TypeScript (TSX, one component per file) |
| Database | SQLite via `better-sqlite3` |
| Encryption | Client-side AES-256-GCM |
| API | Versioned REST API (`/api/v1`) + standalone CLI |
| Deployment | Docker, Render, Railway, Vercel |

---

## Features

### Paste Management

| Capability | Details |
|---|---|
| Create | Text, code, logs, and configuration pastes |
| Edit | Update existing pastes (owner token required) |
| Delete | Delete owned pastes using secure ownership tokens |
| Fork | Duplicate an existing paste |
| Revisions | Up to 50 previous versions preserved |
| Restore | Restore an earlier revision |
| Expiration | Automatic expiry — presets from `5m` to `1y` or `never` |
| Custom slugs | Custom paste URLs |
| Visibility | Public, unlisted, and encrypted |
| Burn after read | One-time paste consumption |
| Open discussion | PrivateBin-style comments per paste (encrypted on encrypted pastes) |
| File attachment | One file per paste, up to 10 MB (encrypted on encrypted pastes) |
| Password protection | Password-based access protection |
| Raw content | Plain-text retrieval (`/raw/:id`, `/api/v1/paste/:id/raw`) |
| Download | Download paste content (`/dl/:id`) |

### Content Intelligence

| Capability | Details |
|---|---|
| Language detection | Automatic programming-language detection |
| Languages | 96 programming languages supported |
| Highlighting | Language-specific syntax highlighting |
| Markdown | Rendering with sanitization |
| HTML preview | Sandboxed iframe preview |
| Presentation | Line-numbered code, live editor language hints |
| Search | Search by content and title, language-based filtering |
| Sorting | Popularity and recent-activity sorting |

### Privacy and Security

| Layer | Implementation |
|---|---|
| Transport | HTTPS recommended |
| Encryption | Client-side AES-256-GCM |
| Key derivation | PBKDF2-SHA256, 210,000 iterations |
| Password storage | Salted scrypt hashes |
| Ownership | Random delete tokens (hashes never exposed via API) |
| Secret comparison | Constant-time comparison |
| API protection | Optional API key (`X-API-Key`) |
| Rate limiting | Separate read / write / bridge limits |
| Browser security | Strict CSP, sandboxed HTML, sanitized Markdown |
| Expiration | Automatic expiry sweeper |

### Web Application

| Feature | Details |
|---|---|
| Frontend | React 19 + Vite + TypeScript, senior folder structure, one component per file |
| Navigation | Floating nav — New paste, Explore, My pastes, Bridge, Docs, Command palette, Themes |
| Action bar | Context-aware — editor actions vs. viewer actions (copy, raw, download, fork, edit, history, delete) |
| Editor | Drag-and-drop files, live byte counter, tab-to-indent, keyboard shortcuts, searchable language selector, discussion toggle, file attachment |
| Workspace | Browser-local paste history, delete-token management, export/import history |
| Themes | Light and dark, responsive mobile interface |
| Command palette | `Ctrl + K` / `Cmd + K` |
| Feedback | Sileo toasts, gooey search tabs (vendored) |

### Developer Platform

| Feature | Details |
|---|---|
| REST API | Versioned (`/api/v1`), consistent response envelopes |
| CLI | Standalone Node.js script, zero runtime dependencies |
| CLI modes | Direct commands, JSON output, interactive menu (`pastebin ui`) |
| Shell completion | `pastebin completion` |
| Bridge | pastebin.com import / export via the bridge API |
| Raw endpoints | Raw and download endpoints for automation |

### Deployment

| Feature | Details |
|---|---|
| Docker | `Dockerfile` + `docker-compose.yml`, health-check support |
| Render | `render.yaml` Blueprint, health check at `/api/v1/system/health` |
| Railway | Persistent volume mounted at `/app/data` |
| Vercel | `vercel.json` + `api/index.js` — see the storage note under [Deployment](#deployment) |
| Storage | SQLite via `better-sqlite3`, persistent-volume ready |

---

## API Reference

Base URL (local):

```text
http://localhost:3000
```

### Response contract

Success:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "request_id": "",
    "timestamp": "",
    "version": "2.0.1"
  }
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "An error occurred"
  }
}
```

### Endpoint overview

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/paste` | Create paste |
| POST | `/api/v1/paste/import` | Import paste |
| GET | `/api/v1/paste` | List and search pastes (`?q=&language=&sort=&limit=&offset=`) |
| GET | `/api/v1/paste/:id/meta` | Retrieve metadata |
| POST | `/api/v1/paste/:id/view` | Read content (`{ password? }`) |
| GET | `/api/v1/paste/:id/raw` | Raw content |
| GET | `/api/v1/paste/:id/comments` | List discussion comments (`X-Paste-Password?`) |
| POST | `/api/v1/paste/:id/comments` | Post a comment (`{ content, password? }`) |
| GET | `/api/v1/paste/:id/attachment` | Download attachment (`X-Paste-Password?`) |
| PUT | `/api/v1/paste/:id` | Update paste (`{ delete_token, ... }`) |
| DELETE | `/api/v1/paste/:id` | Delete paste (`{ delete_token }`) |
| POST | `/api/v1/paste/:id/fork` | Fork paste |
| GET | `/api/v1/paste/:id/revisions` | List revisions (`X-Delete-Token`) |
| GET | `/api/v1/paste/:id/revisions/:rev` | Retrieve revision (`X-Delete-Token`) |
| POST | `/api/v1/detect` | Detect language (`{ content }`) |
| GET | `/api/v1/languages` | Supported languages |
| GET | `/api/v1/expiry` | Expiration presets |
| GET | `/api/v1/system/health` | Health check |
| GET | `/api/v1/system/status` | System status |
| GET | `/raw/:id` | Raw content (short route) |
| GET | `/dl/:id` | Download (short route) |
| GET | `/p/:id/raw` | Raw content (short route) |
| GET | `/p/:id/download` | Download (short route) |

### 1. Create a paste

```http
POST /api/v1/paste
```

```bash
curl -X POST "http://localhost:3000/api/v1/paste" \
  -H "Content-Type: application/json" \
  -d '{"content": "Hello PasteBin", "title": "Hello", "visibility": "public", "expire": "1d"}'
```

Request fields: `content` (required), `title?`, `language?`, `visibility?` (`public` / `unlisted` / `encrypted`), `password?`, `burn_after_read?`, `discussion?`, `attachment?` (`{ filename, mime, data }` with base64 `data`, max 10 MB), `expire?` (`5m` … `1y`, `never`), `slug?`.

`discussion: true` enables PrivateBin-style comments; it cannot be combined with `burn_after_read`. On encrypted pastes, comment content must be a `paste-encrypted:v1` envelope and the attachment bytes must be client-encrypted with the paste key (filename/mime embedded in the encrypted payload, so meta returns `attachment_filename: null`). Paste meta also carries `discussion`, `comment_count`, `has_attachment`, `attachment_filename`, `attachment_mime` and `attachment_size`.

Example response:

```json
{
  "success": true,
  "data": {
    "id": "abc123",
    "url": "http://localhost:3000/p/abc123",
    "delete_token": "…"
  },
  "meta": { "request_id": "…", "timestamp": "…", "version": "2.0.1" }
}
```

Keep the `delete_token` — it is the only way to edit, delete, or read revisions. It is never returned again.

### 2. Read a paste

```http
POST /api/v1/paste/:id/view
```

```bash
curl -X POST "http://localhost:3000/api/v1/paste/abc123/view" \
  -H "Content-Type: application/json" \
  -d '{"password": "secret-if-set"}'
```

Raw, no JSON wrapper:

```bash
curl "http://localhost:3000/raw/abc123"
curl "http://localhost:3000/dl/abc123" -o paste.txt
```

### 3. List and search

```http
GET /api/v1/paste?q=&language=&sort=&limit=&offset=
```

```bash
curl "http://localhost:3000/api/v1/paste?q=hello&sort=recent&limit=20"
```

### 4. Update / delete / fork

```bash
# Update (owner only)
curl -X PUT "http://localhost:3000/api/v1/paste/abc123" \
  -H "Content-Type: application/json" \
  -d '{"delete_token": "…", "content": "Updated content"}'

# Delete (owner only)
curl -X DELETE "http://localhost:3000/api/v1/paste/abc123" \
  -H "Content-Type: application/json" \
  -d '{"delete_token": "…"}'

# Fork
curl -X POST "http://localhost:3000/api/v1/paste/abc123/fork" \
  -H "Content-Type: application/json" \
  -d '{"title": "My copy"}'
```

### 5. Revisions

```bash
curl "http://localhost:3000/api/v1/paste/abc123/revisions" \
  -H "X-Delete-Token: …"

curl "http://localhost:3000/api/v1/paste/abc123/revisions/2" \
  -H "X-Delete-Token: …"
```

### 6. Meta endpoints

```bash
curl "http://localhost:3000/api/v1/languages"
curl "http://localhost:3000/api/v1/expiry"
curl -X POST "http://localhost:3000/api/v1/detect" \
  -H "Content-Type: application/json" \
  -d '{"content": "def hello(): pass"}'
curl "http://localhost:3000/api/v1/system/health"
curl "http://localhost:3000/api/v1/system/status"
```

### Authentication

Optional API key (when `PASTEBIN_API_KEY` is set):

```http
X-API-Key: YOUR_API_KEY
```

Paste ownership operations use:

```http
X-Delete-Token: YOUR_DELETE_TOKEN
```

### HTTP status codes

| Code | Meaning |
|---|---|
| `200` | Success |
| `400` | Bad JSON / invalid request (`BAD_JSON`) |
| `401` / `403` | Missing or wrong API key / delete token |
| `404` | Paste or endpoint not found (`NOT_FOUND`) |
| `413` | Payload too large (`PAYLOAD_TOO_LARGE`) |
| `429` | Rate limit exceeded (read 240/min, write 30/min, bridge 20/min by default) |

---

## Command Line Interface

Standalone Node.js script, no external runtime dependencies. Requires Node.js 20+.

### Install

```bash
npm install -g .
```

Configure the server:

```bash
pastebin config set server https://your-domain.com
```

Run directly:

```bash
node cli/pastebin.js
```

### Commands

| Command | Purpose |
|---|---|
| `new` | Create a paste |
| `get` | Retrieve paste content |
| `raw` | Retrieve raw content |
| `info` | Retrieve metadata |
| `edit` | Edit a paste |
| `fork` | Fork a paste |
| `delete` | Delete a paste |
| `revisions` | Manage revision history |
| `list` | List or search pastes |
| `import` | Import remote pastes |
| `bridge` | Manage external bridge operations |
| `history` | View local history |
| `config` | Manage CLI settings |
| `ui` | Launch interactive menu |
| `completion` | Generate shell completion |

### Examples

```bash
echo "Hello PasteBin" | pastebin new -t "Hello"
pastebin new ./notes.md --public
pastebin new --text "Secret message" --encrypt
pastebin new --text "Temporary message" --burn
pastebin get <id>
pastebin edit <id> --file ./updated.txt
pastebin revisions <id>
pastebin ui
```

---

## External Service Bridge

PasteBin provides an integration layer for supported pastebin.com API operations. Configure with `PASTEBIN_DEV_KEY`. Accessible through the web interface, REST API, or CLI.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/bridge/pastebin/paste` | Create remote paste |
| GET | `/api/v1/bridge/pastebin/raw/:id` | Retrieve remote raw content |
| GET | `/api/v1/bridge/pastebin/trends` | Retrieve trending pastes |
| POST | `/api/v1/bridge/pastebin/login` | Authenticate remote user |
| POST | `/api/v1/bridge/pastebin/pastes` | List remote user pastes |
| POST | `/api/v1/bridge/pastebin/user` | Retrieve remote account details |
| POST | `/api/v1/bridge/pastebin/delete` | Delete remote paste |
| GET | `/api/v1/bridge/pastebin/formats` | Retrieve supported formats |

---

## Architecture

```mermaid
flowchart TD
    A[Web Client] --> B[Express Server]
    C[CLI Client] --> B
    B --> D[REST API - /api/v1]
    D --> E[Paste Service]
    D --> F[Bridge Service]
    D --> G[Meta Service]
    E --> H[SQLite - better-sqlite3]
    H --> I[Revision Store]
    H --> J[Expiration Sweeper]
    F --> K[pastebin.com API]
    B --> L[Static Frontend - ES modules]
```

### Request lifecycle

1. The web client or CLI sends a request to the Express server.
2. Security headers, CORS, compression, and JSON parsing middleware run.
3. Read / write / bridge rate limiters apply per route group.
4. The paste service validates input, checks ownership (delete token) or API key, and talks to SQLite.
5. Responses use the consistent `{success, data, meta}` envelope.
6. An expiry sweeper removes expired pastes automatically.

---

## Encryption Architecture

PasteBin supports client-side encryption using AES-256-GCM. The server never sees the key.

### Encryption workflow

```text
User Content
     |
     v
Generate Encryption Key
     |
     v
Derive Key with PBKDF2
     |
     v
Encrypt using AES-256-GCM
     |
     v
Create Encrypted Envelope
     |
     v
Send Envelope to Server
     |
     v
Store Encrypted Content
     |
     v
Share URL with Key Fragment
     |
     v
Recipient Decrypts Locally
```

### Cryptographic parameters

| Parameter | Value |
|---|---|
| Cipher | AES-256-GCM |
| Key Derivation | PBKDF2-SHA256 |
| Iterations | 210,000 |
| Salt | Random |
| IV | Random |
| Authentication | GCM authentication tag |
| Key Sharing | URL fragment |

### Envelope format

```text
paste-encrypted:v1:<iterations>:<salt>:<iv>:<ciphertext>
```

The URL fragment is not included in ordinary HTTP requests, so the decryption key stays out of the server request.

**Security note:** anyone with the complete encrypted share link may be able to decrypt the paste. Treat the full link as a secret.

### Privacy principles

- Encryption keys remain outside the server request when shared through URL fragments.
- Password hashes are not returned by API responses.
- Delete-token hashes are not exposed through API responses.
- Unlisted pastes are not included in public enumeration.
- Encrypted content is stored as an encrypted envelope.
- HTML previews execute inside a restricted sandbox.

---

## Installation

<details>
<summary><strong>Local setup (click to expand)</strong></summary>

### Requirements

- Node.js 20 or newer.
- npm.
- SQLite-compatible environment.

### Clone the repository

```bash
git clone https://github.com/raihan-rifat07/PasteBin.git
cd PasteBin
```

### Install dependencies

```bash
npm install
```

### Configure environment

```bash
cp .env.example .env
```

### Build the frontend and start

```bash
npm run build   # type-check + Vite build into dist/
npm start       # Express serves the API and dist/
```

For frontend development, run the API and Vite side by side (Vite proxies
`/api`, `/raw` and `/dl` to Express on port 3000):

```bash
npm run dev:server   # terminal 1: Express with --watch
npm run dev          # terminal 2: Vite on http://localhost:5173
```

Open:

```text
http://localhost:3000
```

### Docker quick start

```bash
docker compose up -d --build
```

</details>

---

## Deployment

### Docker

Build the image:

```bash
docker build -t pastebin .
```

Run the container:

```bash
docker run -d \
  --name pastebin \
  --restart unless-stopped \
  -p 3000:3000 \
  -v pastebin-data:/app/data \
  -e PASTEBIN_API_KEY=change-me \
  pastebin
```

### Render

1. Push the repository to GitHub.
2. Create a new Blueprint in Render.
3. Connect the repository.
4. Configure environment variables.
5. Attach persistent storage when needed.
6. Deploy the service.

### Railway

1. Create a Railway project.
2. Deploy from GitHub.
3. Add a persistent volume.
4. Mount it at `/app/data`.
5. Configure environment variables.
6. Deploy the application.

### Vercel

```bash
npm install -g vercel
vercel
```

**Important:** Vercel serverless functions do not provide persistent local storage. SQLite data stored in `/tmp` may be lost when an instance is recycled. For durable production storage, use a persistent-volume host.

---

## Testing

There is no automated test suite or CI yet — `package.json` has no test script (see [Roadmap](#roadmap)).

Smoke-test a local run manually:

```bash
npm start
curl "http://localhost:3000/api/v1/system/health"
```

Then verify paste creation, retrieval, and ownership operations through the API or web UI.

---

## Environment Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `DATA_DIR` | `./data` | Database directory |
| `PASTEBIN_API_KEY` | Empty | Optional API key |
| `PASTEBIN_DEV_KEY` | Empty | External bridge developer key |
| `MAX_PASTE_BYTES` | `1048576` | Default paste size (1 MB) |
| `MAX_AUTH_PASTE_BYTES` | `5242880` | Authenticated paste size (5 MB) |
| `MAX_ATTACHMENT_BYTES` | `10485760` | Attachment size limit (10 MB) |
| `RATE_READ_PER_MIN` | `240` | Read request limit |
| `RATE_WRITE_PER_MIN` | `30` | Write request limit |
| `RATE_BRIDGE_PER_MIN` | `20` | Bridge request limit |

---

## Project Structure

```text
PasteBin/
├── api/
│   └── index.js            # Vercel serverless entry
├── server.js               # Entry point (node server.js)
├── server/                 # Express backend (CommonJS)
│   ├── app.js              # Express app, middleware, mounts, serves dist/
│   ├── db.js               # SQLite (better-sqlite3) + migrations
│   ├── paste-service.js    # Paste CRUD, comments, attachments, revisions
│   ├── import.js           # Paste import
│   ├── languages.js        # 96-language catalog + detection
│   ├── helpers.js
│   ├── bridge/
│   │   └── pastebin-com.js # pastebin.com bridge client
│   ├── middleware/
│   │   ├── auth.js
│   │   └── rateLimiter.js
│   └── routes/
│       ├── paste.js        # /api/v1/paste/* (+ comments, attachment)
│       ├── files.js        # /raw, /dl, /p/:id/*
│       ├── meta.js         # languages, expiry, detect, system
│       └── bridge.js       # /api/v1/bridge/pastebin/*
├── src/                    # React + Vite + TypeScript frontend
│   ├── main.tsx            # Entry (theme, toasts)
│   ├── App.tsx             # Route table
│   ├── pages/              # Home, Paste, Edit, Explore, Account, Bridge, Docs
│   ├── features/
│   │   ├── editor/         # Editor, EncryptionPanel, AttachmentField
│   │   └── paste/          # Header, Content, Comments, Attachment, Revisions
│   ├── components/
│   │   ├── ui/             # Icon, Dropdown, PasteList
│   │   └── layout/         # Navbar, ActionBar, CommandPalette
│   ├── lib/                # crypto, router, store, theme, render, format
│   ├── services/api.ts     # Typed API client
│   ├── hooks/
│   ├── types/
│   └── styles/style.css
├── public/                 # Copied into dist/ by Vite
│   ├── vendor/             # sileo-toast, gooey-search-tabs
│   └── favicon.svg
├── index.html              # Vite entry page
├── vite.config.ts          # Build + dev proxy to Express
├── tsconfig.json
├── cli/
│   └── pastebin.js         # Standalone CLI (bin: pastebin)
├── data/                   # SQLite data dir (gitignored, .gitkeep)
├── docs/
│   ├── banner.png          # Hero banner (used in Screenshots)
│   └── favicon-512.png     # App icon
├── Dockerfile
├── docker-compose.yml
├── render.yaml
├── vercel.json
├── .env.example
├── package.json            # version 2.1.0
└── README.md
```

---

## Storage and Data Lifecycle

PasteBin uses SQLite through `better-sqlite3`.

### Storage responsibilities

- Paste metadata and content.
- Ownership-token hashes.
- Password hashes.
- Revision history (up to 50 versions).
- View statistics.
- Expiration metadata.

### Lifecycle

```text
Create → Validate → Store → Publish → View / Edit / Fork → Expire or Delete
```

### Persistence

For production, configure a persistent storage directory:

```env
DATA_DIR=/app/data
```

Back up the database regularly and test recovery procedures.

---

## Limitations

- No user accounts — ownership is by delete token only. Lose the token, lose owner access.
- No admin dashboard or role-based access control (see [Roadmap](#roadmap)).
- Encrypted pastes are only as safe as the share link — anyone with the full link can decrypt.
- Vercel deployments lose SQLite data on instance recycle (use a persistent-volume host for production).
- Paste size caps: 1 MB default, 5 MB authenticated (`MAX_PASTE_BYTES` / `MAX_AUTH_PASTE_BYTES`).
- No automated tests or CI yet (see [Roadmap](#roadmap)).

---

## Security Best Practices

For production deployments:

1. Use HTTPS.
2. Set a strong API key.
3. Never commit `.env` files.
4. Use persistent database storage.
5. Keep dependencies updated.
6. Configure reverse-proxy security correctly.
7. Back up SQLite data.
8. Protect delete tokens.
9. Use encryption for sensitive content.
10. Restrict access to private infrastructure.
11. Monitor rate limits and server errors.
12. Avoid publishing secrets in public pastes.

---

## Roadmap

The following items represent potential future development. They are not claims of existing functionality.

### Platform and Accounts

- [ ] User registration and login.
- [ ] User profiles.
- [ ] Admin dashboard.
- [ ] Role-based access control.
- [ ] Team workspaces.
- [ ] Shared paste collections.

### Automation

- [ ] Scheduled paste publishing.
- [ ] Webhook notifications.
- [ ] Automated backup scheduling.
- [ ] Broken-link monitoring.
- [ ] Duplicate content detection.
- [ ] Configurable automation workflows.
- [ ] Event-based automation triggers.

### Storage

- [ ] S3-compatible storage.
- [ ] Cloud storage providers.
- [ ] Database backup and restore UI.
- [ ] Storage usage analytics.
- [ ] Retention policies.

### API and Integrations

- [ ] API key management dashboard.
- [ ] Personal access tokens.
- [ ] API usage analytics.
- [ ] OpenAPI specification.
- [ ] SDKs for popular languages.
- [ ] Webhook delivery logs.

### Analytics and Observability

- [ ] Advanced usage dashboard.
- [ ] Paste view analytics.
- [ ] Audit logs.
- [ ] Error monitoring.
- [ ] Performance metrics.
- [ ] Database health monitoring.
- [ ] Operational alerting.

### User Experience

- [ ] Progressive Web App.
- [ ] Advanced editor integrations.
- [ ] Collaborative editing.
- [ ] Paste collections.
- [ ] Advanced search filters.
- [ ] Custom themes.
- [ ] Accessibility improvements.

### Reliability and Testing

- [ ] Automated unit tests.
- [ ] Integration tests.
- [ ] End-to-end tests.
- [ ] Continuous integration.
- [ ] Automated release workflow.
- [ ] Database migration framework.

---

## Contributing

Contributions are welcome — bug reports, feature suggestions, documentation improvements, code changes, reviews, and security/performance work.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes within the existing architecture.
4. Verify API compatibility; test paste creation, retrieval, and ownership operations.
5. Check responsive web layouts and deployment configuration.
6. Open a pull request.

---

## License
Copyright (C) 2026 Raihan A. (raihan-rifat07).
Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0). See LICENSE for the full text.

---

<p align="center">
  <strong>PasteBin</strong>
  <br>
  <sub>Your content. Your security. Your infrastructure.</sub>
  <br><br>
  <a href="https://github.com/raihan-rifat07/PasteBin">GitHub Repository</a>
  <br>
  <sub>Built with Node.js · Express · SQLite · Vanilla JavaScript</sub>
</p>
