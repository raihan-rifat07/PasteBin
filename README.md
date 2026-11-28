# PasteBin

<p align="center">
  <strong>Self-Hosted Paste Platform for Modern Developers</strong>
</p>

<p align="center">
  Secure. Private. Extensible. Developer-Focused.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/Express.js-Backend-000000?logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/SQLite-Database-003B57?logo=sqlite&logoColor=white" />
  <img src="https://img.shields.io/badge/API-REST%20v1-blue" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg" />
  <img src="https://img.shields.io/badge/Deployment-Docker%20Ready-2496ED?logo=docker&logoColor=white" />
</p>

---

## Overview

**PasteBin** is a powerful, self-hosted paste management and code-sharing platform built for developers, engineering teams, and infrastructure enthusiasts.

It provides a unified environment for creating, managing, securing, discovering, and sharing text-based content.

From simple text snippets to encrypted configuration files, PasteBin combines a modern web experience, a developer-friendly REST API, and a standalone command-line interface into one lightweight application.

Unlike hosted paste services, PasteBin gives you control over your application, data, storage, security policies, and deployment infrastructure.

### Platform Highlights

- Advanced paste lifecycle management.
- Client-side end-to-end encryption.
- Password-protected and burn-after-read pastes.
- Custom URLs and configurable expiration.
- Revision history and version restoration.
- Paste forking and content discovery.
- Searchable developer workspace.
- REST API and CLI integration.
- External paste service bridge.
- Automated expiration management.
- Rate limiting and security hardening.
- Docker-based self-hosting.

---

## Table of Contents

1. [Platform Features](#platform-features)
2. [Paste Management](#paste-management)
3. [Privacy and Security](#privacy-and-security)
4. [Web Application](#web-application)
5. [Developer Experience](#developer-experience)
6. [Encryption Architecture](#encryption-architecture)
7. [REST API](#rest-api)
8. [Command Line Interface](#command-line-interface)
9. [External Service Bridge](#external-service-bridge)
10. [Installation](#installation)
11. [Deployment](#deployment)
12. [Environment Configuration](#environment-configuration)
13. [System Architecture](#system-architecture)
14. [Storage and Data Lifecycle](#storage-and-data-lifecycle)
15. [Performance and Reliability](#performance-and-reliability)
16. [Security Best Practices](#security-best-practices)
17. [Development](#development)
18. [Roadmap](#roadmap)
19. [Contributing](#contributing)
20. [License](#license)

---

## Platform Features

### Paste Lifecycle Management

| Capability | Description |
|---|---|
| Create | Create text, code, logs, and configuration pastes |
| Edit | Update existing pastes |
| Delete | Delete owned pastes using secure ownership tokens |
| Fork | Duplicate an existing paste |
| Revisions | Preserve up to 50 previous versions |
| Restore | Restore an earlier revision |
| Expiration | Automatically expire old pastes |
| Custom Slugs | Create custom paste URLs |
| Visibility | Public, unlisted, and encrypted |
| Burn After Read | One-time paste consumption |
| Password Protection | Add password-based access protection |
| Raw Content | Retrieve plain-text content |
| Download | Download paste content |

### Content Intelligence

- Automatic programming-language detection.
- Support for 96 programming languages.
- Language-specific syntax highlighting.
- Markdown rendering with sanitization.
- Sandboxed HTML preview.
- Line-numbered code presentation.
- Live editor language hints.
- Search by content and title.
- Language-based filtering.
- Popularity and recent-activity sorting.

### Developer Platform

- Versioned REST API.
- Standalone CLI.
- Interactive terminal menu.
- JSON response mode.
- File and stdin support.
- Remote paste management.
- External paste importing.
- Raw and download endpoints.
- Shell completion support.
- API-key-based access control.

---

## Paste Management

PasteBin provides a complete workflow for managing shared content.

### Visibility Modes

| Mode | Description |
|---|---|
| Public | Discoverable through public listings |
| Unlisted | Accessible through its unique link |
| Encrypted | Content encrypted before reaching the server |

### Expiration Presets

```text
10m
1h
1d
1w
2w
1m
6m
1y
never
```

### Paste Ownership

Each paste receives a unique delete token.

The token provides access to supported owner operations without requiring user accounts.

Owner operations include:

- Editing content.
- Deleting a paste.
- Viewing revision history.
- Reading previous revisions.
- Managing paste versions.

---

## Privacy and Security

Security is a core part of PasteBin's design.

### Security Layers

| Layer | Implementation |
|---|---|
| Transport | HTTPS recommended |
| Encryption | Client-side AES-256-GCM |
| Key Derivation | PBKDF2-SHA256 |
| Password Storage | Salted scrypt hashes |
| Ownership | Random delete tokens |
| Secret Comparison | Constant-time comparison |
| API Protection | Optional API key |
| Rate Limiting | Read, write, and bridge limits |
| Browser Security | Strict CSP |
| HTML Rendering | Sandboxed iframe |
| Markdown | Sanitized output |
| Expiration | Automatic expiry sweeper |

### Privacy Principles

- Encryption keys remain outside the server request when shared through URL fragments.
- Password hashes are not returned by API responses.
- Delete-token hashes are not exposed through API responses.
- Unlisted pastes are not included in public enumeration.
- Encrypted content is stored as an encrypted envelope.
- HTML previews execute inside a restricted sandbox.

---

## Web Application

PasteBin includes a dependency-free frontend built using native JavaScript ES modules.

No frontend compilation or bundling step is required.

### Interface Architecture

**Floating Navigation**

- New paste.
- Explore.
- My pastes.
- External bridge.
- Documentation.
- Command palette.
- Theme controls.

**Context-Aware Action Bar**

Actions change according to the active page.

Editor actions:

- Create paste.
- Upload content.
- Clear editor.

Paste viewer actions:

- Copy content.
- Copy share link.
- Open raw content.
- Download.
- Fork.
- Edit.
- View history.
- Delete.

### Editor Experience

- Drag-and-drop file support.
- Live byte counter.
- Automatic language detection hints.
- Tab-to-indent support.
- Keyboard shortcuts.
- Configurable visibility.
- Expiration controls.
- Searchable language selector.

### User Workspace

- Browser-local paste history.
- Delete-token management.
- Export and import history.
- Searchable paste discovery.
- Light and dark themes.
- Responsive mobile interface.

### Command Palette

Open the command palette using:

```text
Ctrl + K
```

On macOS:

```text
Cmd + K
```

The command palette provides quick access to supported application actions.

---

## Developer Experience

PasteBin is designed to integrate into developer workflows.

### Supported Workflows

- Create pastes from source files.
- Share terminal output.
- Store temporary logs.
- Share code snippets.
- Import existing public pastes.
- Access content through raw endpoints.
- Automate paste creation using HTTP requests.
- Manage pastes using the CLI.
- Integrate external applications through the REST API.

### Frontend Technology

The web interface uses:

- Native ES modules.
- Browser Fetch API.
- Web Crypto API.
- CSS-based responsive layouts.
- Browser local storage.

### CLI Technology

The CLI is implemented as a standalone Node.js script without external runtime dependencies.

---

## Encryption Architecture

PasteBin supports client-side encryption using AES-256-GCM.

### Encryption Workflow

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

### Cryptographic Parameters

| Parameter | Value |
|---|---|
| Cipher | AES-256-GCM |
| Key Derivation | PBKDF2-SHA256 |
| Iterations | 210,000 |
| Salt | Random |
| IV | Random |
| Authentication | GCM authentication tag |
| Key Sharing | URL fragment |

### Envelope Format

```text
paste-encrypted:v1:<iterations>:<salt>:<iv>:<ciphertext>
```

The URL fragment is not included in ordinary HTTP requests, allowing the application to keep the decryption key out of the server request.

**Security note:** Anyone with the complete encrypted share link may be able to decrypt the paste. Treat the full link as a secret.

---

## REST API

PasteBin exposes a versioned REST API for application integrations and automation.

### API Response Contract

Successful response:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "request_id": "",
    "timestamp": "",
    "version": "2.0.0"
  }
}
```

Error response:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "An error occurred"
  }
}
```

### Core API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/paste` | Create paste |
| POST | `/api/v1/paste/import` | Import paste |
| GET | `/api/v1/paste` | List and search pastes |
| GET | `/api/v1/paste/:id/meta` | Retrieve metadata |
| POST | `/api/v1/paste/:id/view` | Read content |
| PUT | `/api/v1/paste/:id` | Update paste |
| DELETE | `/api/v1/paste/:id` | Delete paste |
| POST | `/api/v1/paste/:id/fork` | Fork paste |
| GET | `/api/v1/paste/:id/revisions` | List revisions |
| GET | `/api/v1/paste/:id/revisions/:rev` | Retrieve revision |
| POST | `/api/v1/detect` | Detect language |
| GET | `/api/v1/languages` | Supported languages |
| GET | `/api/v1/expiry` | Expiration presets |
| GET | `/api/v1/system/health` | Health check |
| GET | `/api/v1/system/status` | System status |

### Authentication

Optional API authentication can be enabled through:

```env
PASTENEXUS_API_KEY=your-secret-api-key
```

Send the API key through:

```http
X-API-Key: YOUR_API_KEY
```

Paste ownership operations use:

```http
X-Delete-Token: YOUR_DELETE_TOKEN
```

### API Features

- JSON request and response handling.
- Consistent response envelopes.
- Versioned endpoint namespace.
- Request metadata.
- Structured error responses.
- Optional API key enforcement.
- Configurable payload limits.
- Rate-limited operations.

---

## Command Line Interface

PasteBin includes a lightweight CLI for terminal-based workflows.

### Requirements

- Node.js 20+
- No external runtime dependencies.

### Installation

```bash
npm install -g .
```

Configure the server:

```bash
pastenexus config set server https://your-domain.com
```

Run directly:

```bash
node cli/pastenexus.js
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

### CLI Examples

Create from stdin:

```bash
echo "Hello PasteBin" | pastenexus new -t "Hello"
```

Create from a file:

```bash
pastenexus new ./notes.md --public
```

Create an encrypted paste:

```bash
pastenexus new --text "Secret message" --encrypt
```

Create a one-time paste:

```bash
pastenexus new --text "Temporary message" --burn
```

Retrieve content:

```bash
pastenexus get <id>
```

Edit a paste:

```bash
pastenexus edit <id> --file ./updated.txt
```

View revisions:

```bash
pastenexus revisions <id>
```

Launch interactive mode:

```bash
pastenexus ui
```

---

## External Service Bridge

PasteBin provides an integration layer for supported pastebin.com API operations.

### Supported Operations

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

### Configuration

```env
PASTEBIN_DEV_KEY=your-developer-key
```

The bridge can be accessed through the web interface, REST API, or CLI.

---

## Installation

### Requirements

- Node.js 20 or newer.
- npm.
- SQLite-compatible environment.

### Clone Repository

```bash
git clone https://github.com/raihan-rifat07/PasteBin.git
cd PasteBin
```

### Install Dependencies

```bash
npm install
```

### Configure Environment

```bash
cp .env.example .env
```

### Start Application

```bash
npm start
```

Open:

```text
http://localhost:3000
```

### Docker Quick Start

```bash
docker compose up -d --build
```

---

## Deployment

### Docker Deployment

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
  -e PASTENEXUS_API_KEY=change-me \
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

Install the CLI:

```bash
npm install -g vercel
```

Deploy:

```bash
vercel
```

**Important:** Vercel serverless functions do not provide persistent local storage. SQLite data stored in `/tmp` may be lost when an instance is recycled. For durable production storage, use a persistent-volume host.

---

## Environment Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `DATA_DIR` | `./data` | Database directory |
| `PASTENEXUS_API_KEY` | Empty | Optional API key |
| `PASTEBIN_DEV_KEY` | Empty | External bridge developer key |
| `MAX_PASTE_BYTES` | `1048576` | Default paste size |
| `MAX_AUTH_PASTE_BYTES` | `5242880` | Authenticated paste size |
| `RATE_READ_PER_MIN` | `240` | Read request limit |
| `RATE_WRITE_PER_MIN` | `30` | Write request limit |
| `RATE_BRIDGE_PER_MIN` | `20` | Bridge request limit |

---

## System Architecture

```text
                    PasteBin Platform
                           |
             +-------------+-------------+
             |                           |
         Web Client                  CLI Client
             |                           |
             +-------------+-------------+
                           |
                       REST API
                           |
                    Express Server
                           |
           +---------------+---------------+
           |               |               |
       Middleware      Paste Service   Bridge Service
           |               |               |
     Authentication    SQLite DB       External API
     Rate Limiting         |
     Security Headers  Revision Store
                           |
                    Expiration Sweeper
```

### Project Structure

```text
PasteBin/
├── api/
│   └── index.js
├── src/
│   ├── app.js
│   ├── db.js
│   ├── paste-service.js
│   ├── import.js
│   ├── languages.js
│   ├── helpers.js
│   ├── bridge/
│   │   └── pastebin-com.js
│   ├── middleware/
│   └── routes/
├── public/
│   ├── index.html
│   ├── css/
│   ├── vendor/
│   └── js/
├── cli/
│   └── pastenexus.js
├── Dockerfile
├── docker-compose.yml
├── render.yaml
├── vercel.json
├── .env.example
├── package.json
└── README.md
```

---

## Storage and Data Lifecycle

PasteBin uses SQLite through `better-sqlite3`.

### Storage Responsibilities

- Paste metadata.
- Paste content.
- Ownership-token hashes.
- Password hashes.
- Revision history.
- View statistics.
- Expiration metadata.

### Lifecycle

```text
Create
  |
  v
Validate
  |
  v
Store
  |
  v
Publish
  |
  v
View / Edit / Fork
  |
  v
Expire or Delete
```

### Persistence

For production, configure a persistent storage directory.

```env
DATA_DIR=/app/data
```

Back up the database regularly and test recovery procedures.

---

## Performance and Reliability

The application includes several features designed to support reliable operation.

- Lightweight Node.js backend.
- SQLite database.
- Native ES-module frontend.
- No frontend build step.
- Configurable payload limits.
- Separate read and write rate limits.
- Automatic expiration sweeper.
- Health-check endpoint.
- Docker health-check support.
- Persistent-volume deployment support.

### Operational Endpoints

Health:

```text
GET /api/v1/system/health
```

Status:

```text
GET /api/v1/system/status
```

These endpoints can be used by supported hosting platforms and monitoring systems.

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

## Development

### Local Development

```bash
npm install
npm start
```

### Recommended Development Workflow

1. Create a feature branch.
2. Implement changes within the existing architecture.
3. Verify API compatibility.
4. Test paste creation and retrieval.
5. Test authentication and ownership operations.
6. Check responsive web layouts.
7. Validate deployment configuration.
8. Submit a pull request.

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

Contributions are welcome.

You can contribute by:

- Reporting bugs.
- Suggesting new features.
- Improving documentation.
- Submitting code changes.
- Reviewing pull requests.
- Improving security and performance.

### Contribution Workflow

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test your implementation.
5. Commit your changes.
6. Open a pull request.

---

## License

PasteBin is distributed under the MIT License.

You are free to use, modify, distribute, and self-host the project in accordance with the license.

---

<p align="center">
  <strong>PasteBin</strong>
  <br />
  Your Content. Your Security. Your Infrastructure.
  <br /><br />
  Built for developers who value control and simplicity.
</p>
