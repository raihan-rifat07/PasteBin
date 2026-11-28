# PasteNexus

A fast, self-hosted pastebin that combines the best ideas of ten open-source paste projects into one codebase: end-to-end encryption, burn-after-read, password protection, custom slugs, revisions, forks, search, a REST API, a zero-dependency CLI with an interactive menu, and a bridge to pastebin.com.

- **Backend:** Node.js, Express, SQLite (`better-sqlite3`)
- **Frontend:** dependency-free ES-module SPA (no build step) with a floating navbar, floating action bar, searchable dropdowns and a command palette
- **CLI:** single file, Node 20+, no dependencies
- **Deploy:** Vercel, Render, Railway, Docker

---

## Contents

1. [Features](#features)
2. [Where each feature comes from](#where-each-feature-comes-from)
3. [Quick start](#quick-start)
4. [Web UI](#web-ui)
5. [End-to-end encryption](#end-to-end-encryption)
6. [REST API](#rest-api)
7. [CLI](#cli)
8. [pastebin.com bridge](#pastebincom-bridge)
9. [GoatBot command](#goatbot-command)
10. [Deployment](#deployment)
11. [Configuration](#configuration)
12. [Security notes](#security-notes)
13. [Project structure](#project-structure)

---

## Features

| Area | What you get |
| --- | --- |
| Pastes | Title, language, expiry, public / unlisted / encrypted visibility, custom slug, 1 MiB limit (5 MiB with an API key) |
| Privacy | Client-side AES-256-GCM encryption, key kept in the URL fragment, optional server-side password (scrypt), burn after read |
| Ownership | Delete token per paste for edit, delete and revision access, no accounts needed |
| Editing | Edit in place, every change stored as a revision (last 50), restore any revision, fork any paste |
| Discovery | Explore page with search, language filter and sort by recent or most viewed, plus server statistics |
| Language tools | 96 languages, automatic detection on create, live detection hint while typing |
| Rendering | Syntax highlighting with line numbers, Markdown rendering (sanitised), sandboxed HTML preview, raw and download endpoints |
| Import | Import any public paste from pastebin.com by URL or ID |
| Bridge | Create, read, list, delete and browse trending pastes on pastebin.com through your own server |
| UI | Floating navbar, floating action bar, searchable dropdown selects, command palette (Ctrl/Cmd+K), light and dark themes, mobile layout |
| CLI | `new`, `get`, `edit`, `fork`, `delete`, `revisions`, `list`, `import`, `bridge`, `config`, interactive `ui`, shell completion |
| Ops | Rate limiting, security headers with a strict CSP, health endpoint, automatic expiry sweeper, Docker image with health check |

---

## Where each feature comes from

PasteNexus is a single new codebase. The ten uploaded projects shaped the feature set:

| Project | Contribution |
| --- | --- |
| **PastebinAPI** | Base architecture: Express + SQLite service layer, response envelope, scrypt hashing, import from pastebin.com, Vercel entry point |
| **paste** | Web UI design and styles, language list, encrypted envelope format, markdown and code rendering, raw and download routes |
| **enclosed** | End-to-end encryption model with the key never reaching the server, burn after read |
| **YABin** | Custom paste paths (slugs), edit after creation, CLI and API-first workflow |
| **PasteMate** | Fork (clone) pastes, search, language filter, public archive, view counters, burn after read, expiry |
| **snips.sh** | Revisions on update, automatic language detection, terminal-first workflow, TTL links |
| **Zluqet** | Simple `--text` and `--file` CLI ergonomics |
| **yoru-pastebin** | Password-protected pastes, hardened defaults, rate limiting, health checks |
| **pastebin** (Python) and **WWW::Pastebin::PastebinCom::API** (Perl) | pastebin.com API surface: paste, login, user pastes, trends, delete, user details, raw |

Not carried over, because they do not fit a single lightweight Node service: the SSH server and TUI of snips.sh (the CLI `ui` command covers the terminal use case), PostgreSQL and S3 storage, Django accounts, and multi-language SDKs.

---

## Quick start

```bash
npm install
cp .env.example .env
npm start
```

Open `http://localhost:3000`.

With Docker:

```bash
docker compose up -d --build
```

Data lives in the `pastenexus-data` volume.

---

## Web UI

- **Floating navbar** with New, Explore, My pastes, Bridge, Docs, command palette and theme switch. It collapses to icons on phones.
- **Floating action bar** that changes per page: Paste, Upload, Clear on the editor; Copy, Link, Raw, Download, Fork, Edit, History, Delete on a paste.
- **Dropdown selects** for language (searchable), expiry, visibility, sort and defaults, with keyboard navigation.
- **Command palette** with `Ctrl/Cmd + K`.
- **Editor:** drag and drop a file, Tab inserts spaces, `Ctrl/Cmd + Enter` pastes, live byte counter, language auto-detection hint.
- **My pastes** keeps your delete tokens in this browser's local storage, with export and import of that history.
- Share links open at `/p/<id>`. A bare `/<slug>` also resolves.

---

## End-to-end encryption

Choose **Encrypted** visibility in the web UI or pass `--encrypt` in the CLI.

1. A key is generated (or you supply one, 8 characters or more).
2. The text is encrypted in your browser or terminal with AES-256-GCM. The key is derived with PBKDF2-SHA256 (210,000 iterations).
3. The server stores only this envelope:

```
paste-encrypted:v1:<iterations>:<salt>:<iv>:<ciphertext>
```

4. The share link carries the key in the URL fragment (`#key=...`), which browsers never send to a server.

Title, language, size and expiry stay visible so the link can prompt for the key. The web UI, the CLI and the GoatBot command all use the same envelope, so a paste created in one can be opened in any other.

---

## REST API

Every response uses one envelope:

```json
{ "success": true, "data": {}, "meta": { "request_id": "", "timestamp": "", "version": "2.0.0" } }
```

Errors return `success: false` with `error.code` and `error.message`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/paste` | Create. Body: `content`, `title?`, `language?` (`auto` allowed), `visibility?` (`public`, `unlisted`, `encrypted`), `password?`, `burn_after_read?`, `expire?`, `slug?` |
| POST | `/api/v1/paste/import` | Import from pastebin.com. Body: `source`, `visibility?`, `expire?` |
| GET | `/api/v1/paste` | List public pastes. Query: `q`, `language`, `sort` (`recent` or `views`), `limit`, `offset` |
| GET | `/api/v1/paste/:id/meta` | Metadata only, does not count as a view |
| POST | `/api/v1/paste/:id/view` | Content, counts a view, burns if configured. Body: `password?` |
| GET | `/raw/:id` and `/dl/:id` | Plain text and attachment download |
| PUT | `/api/v1/paste/:id` | Edit. Needs the delete token. Body: `content?`, `title?`, `language?`, `expire?` |
| POST | `/api/v1/paste/:id/fork` | Copy into a new paste you own |
| GET | `/api/v1/paste/:id/revisions` | Owner revision list, header `X-Delete-Token` |
| GET | `/api/v1/paste/:id/revisions/:rev` | Owner revision content |
| DELETE | `/api/v1/paste/:id` | Delete. Needs the delete token |
| POST | `/api/v1/detect` | Detect a language from `content` |
| GET | `/api/v1/languages` | Language list for dropdowns |
| GET | `/api/v1/expiry` | Expiry presets |
| GET | `/api/v1/system/health` | Liveness |
| GET | `/api/v1/system/status` | Limits and statistics |

Expiry values: `10m`, `1h`, `1d`, `1w` (default), `2w`, `1m`, `6m`, `1y`, `never`.

The delete token can be sent as the `X-Delete-Token` header, a `delete_token` body field or a query parameter. If `PASTENEXUS_API_KEY` is set, creating, importing and forking require an `X-API-Key` header, and valid keys also raise the size limit.

```bash
curl -X POST http://localhost:3000/api/v1/paste \
  -H "Content-Type: application/json" \
  -d '{"content":"hello world","title":"Hello","language":"auto","expire":"1d"}'

curl http://localhost:3000/raw/<id>

curl -X PUT http://localhost:3000/api/v1/paste/<id> \
  -H "X-Delete-Token: <token>" -H "Content-Type: application/json" \
  -d '{"content":"new text"}'
```

---

## CLI

Zero dependencies, Node 20+.

```bash
npm install -g .
pastenexus config set server https://your-app.vercel.app
```

Or run it in place with `node cli/pastenexus.js`.

```bash
echo "hello" | pastenexus new -t Hello -x 1d
pastenexus new ./notes.md --public
pastenexus new --text "secret" --encrypt --burn
pastenexus get <id|url> --key <key>
pastenexus edit <id> --file ./new.txt
pastenexus fork <id>
pastenexus revisions <id>
pastenexus list python
pastenexus import https://pastebin.com/xxxxxxxx
pastenexus history
pastenexus ui
```

| Command | Description |
| --- | --- |
| `new [file]` | Create from a file, stdin or `--text`. Flags: `-t` title, `-l` language, `-x` expire, `-v` visibility, `--public`, `-p` password, `-s` slug, `-b` burn, `-e` encrypt, `-k` key, `-c` copy link |
| `get`, `raw`, `info` | Read content or metadata. Decrypts with `--key` or a `#key=` URL |
| `list [query]` | List or search public pastes |
| `edit`, `fork`, `delete`, `revisions` | Manage pastes you created. Delete tokens are remembered in `~/.config/pastenexus/history.json` |
| `import` | Import from pastebin.com |
| `bridge` | `paste`, `raw`, `trends`, `login`, `logout`, `pastes`, `user`, `delete` on pastebin.com |
| `config` | `list`, `get`, `set`, `unset`, `path` for `server`, `api-key`, `dev-key`, `expire`, `language`, `visibility` |
| `ui` | Interactive menu |
| `completion [shell]` | Bash or zsh completion script |

Global flags: `-j/--json`, `-q/--quiet`, `-o/--output <file>`, `--token <delete-token>`. Environment: `PASTENEXUS_SERVER`, `PASTENEXUS_API_KEY`, `PASTEBIN_DEV_KEY`, `NO_COLOR`.

---

## pastebin.com bridge

Set `PASTEBIN_DEV_KEY` on the server, or send your key per request in the `X-Pastebin-Dev-Key` header. A signed-in user key travels in `X-Pastebin-User-Key`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/bridge/pastebin/paste` | Create on pastebin.com (`public`, `unlisted`, `private`) |
| GET | `/api/v1/bridge/pastebin/raw/:id` | Raw content, including your own private pastes when signed in |
| GET | `/api/v1/bridge/pastebin/trends` | Trending pastes |
| POST | `/api/v1/bridge/pastebin/login` | Exchange username and password for a user key |
| POST | `/api/v1/bridge/pastebin/pastes` | List your pastes |
| POST | `/api/v1/bridge/pastebin/user` | Account details |
| POST | `/api/v1/bridge/pastebin/delete` | Delete one of your pastes |
| GET | `/api/v1/bridge/pastebin/formats` | Supported format codes |

The Bridge page in the web UI wraps all of these and can import any result into PasteNexus.

---

## GoatBot command

`pastenexus.js` ships next to this archive. Copy it into `scripts/cmds/`, then edit the config block at the top:

```js
const CONFIG = {
  baseUrl: "https://your-pastenexus.vercel.app",
  apiKey: "",
};
```

Usage: `/paste new <text> [-t title] [-x 1d] [-l lang] [-p pw] [-s slug] [-b] [-e] [--public]`, plus `get`, `raw`, `info`, `list`, `search`, `fork`, `edit`, `delete`, `mine`, `import`, `detect`, `stats`, `trending`. Replying to a message with `/paste new` pastes that message. Only the user who created a paste through the bot can edit or delete it. Aliases: `paste`, `pb`, `nexus`.

---

## Deployment

### Vercel

```bash
npm i -g vercel
vercel
```

`vercel.json` routes everything through `api/index.js` and bundles `src` and `public`.

> **Important:** Vercel functions have no persistent disk. On Vercel the SQLite file lives in `/tmp`, so pastes disappear when the function instance is recycled. That is fine for demos and short-lived pastes. For storage that survives restarts, use Render, Railway, a VPS with Docker, or point the app at a persistent volume.

### Render

Push the repository and create a Blueprint from `render.yaml`. The free plan has no persistent disk, so pastes reset on redeploy. On a paid plan, attach a disk and set `DATA_DIR` to its mount path so pastes persist.

### Railway or any Docker host

```bash
docker build -t pastenexus .
docker run -d -p 3000:3000 -v pastenexus-data:/app/data -e PASTENEXUS_API_KEY=change-me pastenexus
```

On Railway, mount a volume at `/app/data`.

Behind a reverse proxy, `trust proxy` is already enabled so rate limiting sees the real client address.

---

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATA_DIR` | `./data` (`/tmp` on Vercel) | Directory for the SQLite file |
| `PASTENEXUS_API_KEY` | empty | When set, create, import and fork need `X-API-Key`; a valid key also lifts the size limit |
| `PASTEBIN_DEV_KEY` | empty | Developer key used by the pastebin.com bridge |
| `MAX_PASTE_BYTES` | `1048576` | Size limit without an API key |
| `MAX_AUTH_PASTE_BYTES` | `5242880` | Size limit with a valid API key |
| `RATE_READ_PER_MIN` | `240` | Read requests per minute per IP |
| `RATE_WRITE_PER_MIN` | `30` | Write requests per minute per IP |
| `RATE_BRIDGE_PER_MIN` | `20` | Bridge requests per minute per IP |

---

## Security notes

- Passwords and delete tokens are stored only as salted scrypt hashes and compared in constant time.
- Burn-after-read pastes show a confirmation gate in the web UI, so link previews and crawlers cannot consume them.
- Markdown output is sanitised with DOMPurify. HTML pastes render inside a fully sandboxed iframe with scripts disabled.
- A strict Content-Security-Policy, `nosniff`, `no-referrer` and frame restrictions are sent on every response.
- Encrypted pastes cannot be converted to plain ones and plain pastes cannot be edited into encrypted ones.
- The password hash and delete token hash are never returned by the API.
- Paste IDs are random and unlisted pastes are not enumerable. Treat unlisted links as secrets and use encryption for sensitive data.
- The pastebin.com bridge forwards your developer key and user key only to pastebin.com.

---

## Project structure

```
pastenexus/
├── api/index.js              Vercel entry
├── server.js                 Node entry and expiry sweeper
├── src/
│   ├── app.js                Express app and routing
│   ├── db.js                 SQLite schema
│   ├── paste-service.js      Create, view, edit, fork, revisions, search, stats
│   ├── import.js             pastebin.com import
│   ├── languages.js          Language list, aliases, detection
│   ├── helpers.js            Envelope, hashing, expiry, validation
│   ├── bridge/pastebin-com.js
│   ├── middleware/           auth, security headers, rate limits
│   └── routes/               paste, files, meta, bridge
├── public/
│   ├── index.html
│   ├── css/style.css
│   ├── vendor/vendor.js      marked, highlight.js, DOMPurify bundle
│   └── js/                   router, views, components, lib
├── cli/pastenexus.js
├── Dockerfile
├── docker-compose.yml
├── render.yaml
├── vercel.json
└── .env.example
```

## License

MIT
