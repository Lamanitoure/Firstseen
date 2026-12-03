# First Seen (`t₀`)

**Open provenance archive tracing the earliest documented public appearance and geographic/platform propagation of cultural trends — backed by verifiable public sources, explicit handling of competing claims, and an embedded Relate graph engine.**

> **Editorial rule:** First Seen documents the **"first documented trace, not proof of invention."**

---

## Why & How Relate Is Used ("Context, Connected")

Cultural trends mutate quickly across platforms and countries, and search engines or LLMs frequently confuse the biggest viral repost with the earliest documented source. First Seen models trends, creators, chronological clips, `DERIVES_FROM` lineages, geographic hops, shared motifs, and competing claims as a connected graph rather than isolated rows.

### Relate Modes Used & Architecture

First Seen embeds **Relate (`@relate/relate-wasm` v1.3.0)** in two complementary runtime modes with **zero external graph database setup**:

1. **Embedded Server / CLI / MCP Graph Engine (`src/graph/queries.ts`, `server.ts`, `src/mcp/server.ts`)**
   - Loads schema-validated trend records (`data/trends/*.yaml`) into Relate, executes all 8 `openCypher` rules (`rules/*.cypher`), powers `/api/*` endpoints and static JSON/AI artifacts, and hot-reloads the live graph immediately when new submissions are approved.
2. **In-Browser Relate WebAssembly (`src/web/utils/relateRuntime.ts`)**
   - Hydrates `/data/cypher-seed.json` directly inside the browser in WebAssembly to run:
     - **Global Connected Graph Explorer (`/<lang>/graph/`)**: interactive multi-trend graph across Trends, Creators, Motifs, Platforms, and Countries with node inspection, cross-trend hub ranking, and entity path-finding;
     - **Trend Analysis Workspace (`/<lang>/trend/<id>/analysis/`)**: a read-only Relate workspace for a dossier’s propagation graph, geographic map, competing claims, connections, and openCypher inspector;
     - **Real-Time Contribution Cross-Check (`src/web/utils/relateCrossCheck.ts`)**: checks contributor drafts against the live archive in Relate before submission to catch duplicate canonical URLs (`V18`), link recurring creators, highlight shared motifs, and detect earlier traces.

### Persistence & Rule Parity

- **Persistent, inspectable state:** Canonical archive records live as human- and machine-readable YAML (`data/trends/*.yaml`, 14 public trends + 1 test fixture) alongside `graph/firstseen.rl` and exported `/data/cypher-seed.json` + `/data/rules.json`.
- **100% Rule Parity:** Every Cypher rule in `rules/*.cypher` is verified against a pure TypeScript `ReferenceBackend` in `tests/parity.test.ts` (zero rule drift).

---

## Core Capabilities

- **Accessible Contribution Flow (`/<lang>/contribute/`)**:
  - Designed for non-technical contributors (auto-generated kebab-case trend IDs and sequential step/creator IDs, plain-language validation messages, collapsible optional YAML/schema preview).
  - Supports **New trend**, **Earlier trace**, and **Edit existing record** — both from the Contribute mode switcher and via **Report an earlier trace** / **Propose a correction** buttons on every trend dossier.
  - Includes a live SSRF-safe link reachability check (`POST /api/check-url`), Relate archive cross-check, sliding-window rate limiting, honeypot protection, and optional Cloudflare Turnstile.
- **Protected Moderation Workspace (`/<lang>/moderation/`)**:
  - Direct-URL curator workspace (hidden from public footer navigation) secured with scrypt-hashed passcodes and HMAC-SHA256 Bearer tokens.
  - Works out of the box in **Local Queue mode** (`.firstseen-data/`, approving writes `data/trends/<id>.yaml` and hot-reloads the Relate graph) and switches to **GitHub Pull Request mode** when `GITHUB_TOKEN` + `GITHUB_REPO` are configured. GitHub PRs carry a validated atomic-operation manifest; before merge, the server verifies both the proposed YAML and its one-file scope against that manifest.
- **Audience-separated archival exploration**:
  - The public dossier is a concise chronological reading experience with essential sources and privacy-facade media embeds.
  - The separate, non-indexed **Analysis Workspace** contains the Relate graph, map, conflicts, cross-trend connections, and read-only Cypher inspection. MCP and agent contracts stay machine-facing rather than becoming reader UI.
- **Multilingual & AI-Readable**:
  - 6 auto-discovered locales (`en`, `fr`, `es`, `pt`, `ja`, and RTL `ar`), Schema.org `WebPage` + `ClaimReview` JSON-LD, `/llms.txt`, `/sitemap.xml`, stdio MCP server (`npm run mcp`), and browser WebMCP (`navigator.modelContext`).

---

## Quick Start (Local Development & Judge Walkthrough)

No external API keys, databases, or accounts are required to run and test the full application locally.

### Prerequisites

- **Node.js 22+** and **npm**

### Install & Run

```bash
npm install
npm run lint
npm run check:data -- --include-fixtures
npm test
npm run dev
```

Open `http://localhost:3000`.

### End-to-End Walkthrough for Reviewers

1. **Explore the Archive & Relate Graph**
   - Browse the home archive, search by name or paste a trend URL, and open any dossier (e.g. `Renegade Dance` or `Jerusalema Dance Challenge`).
   - Read the public chronological dossier first. Open **Analysis** (`/<lang>/trend/<id>/analysis/`) for the **Derivation graph**, **Diffusion map**, competing claims, and Relate openCypher inspector; open **Graph** (`/<lang>/graph/`) to inspect cross-trend hubs and entity paths.
2. **Test Layperson Contributions & Live Verification**
   - Click **Report an earlier trace** or **Propose a correction** on any trend dossier (or open `/<lang>/contribute/` and switch modes directly).
   - Paste a public `https://` URL to trigger live HTTP reachability verification and automatic Relate cross-checking, then click **Submit proposal** to receive a tracking ID (`FS-YYYY-XXXX`).
3. **Test Protected Moderation & Live Archive Reload**
   - Navigate directly to `/en/moderation/` (or `/fr/moderation/`).
   - On first launch without `MODERATION_ADMIN_SECRET`, set an 8+ character moderator passcode to claim the workspace, inspect the plain-language diff + URL check summary, and click **Approve & publish** to write the validated YAML and reload the live Relate graph immediately.

---

## Production Configuration (Optional Environment Variables)

Copy `.env.example` to `.env` (or configure environment variables in your host such as Render, Koyeb, or Fly.io):

| Variable | Purpose | Default / Behavior |
| :--- | :--- | :--- |
| `PORT` | HTTP server port | `3000` |
| `SITE_URL` | Canonical public URL for metadata & sitemaps | `http://localhost:3000/` |
| `GITHUB_TOKEN` | GitHub PAT (`contents` & `pull_requests` write) | Omit for local queue mode; set to open/merge PRs on GitHub |
| `GITHUB_REPO` | Target `owner/repo` slug | Parsed from `data/config.yaml` `repo_url` if omitted |
| `GITHUB_BASE_BRANCH` | Target branch for submission PRs | Repository default branch |
| `MODERATION_ADMIN_SECRET` | Static moderator passcode | Required in production; development may use the first-run local claim flow |
| `MODERATION_SESSION_SECRET` | Stable key used to sign moderator sessions | Required in production; use a long random secret |
| `TURNSTILE_SITE_KEY` | Cloudflare Turnstile public site key | Optional; falls back to honeypot + rate limiting |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile server secret | Required alongside `TURNSTILE_SITE_KEY` |
| `FIRSTSEEN_FIXTURES` | Set `1` to include `demo-dance` fixture | Excluded from public views by default |
| `DATABASE_URL` | PostgreSQL connection string (Neon, Supabase, etc.) | Optional; replaces local JSON queue files and persists approved trends across ephemeral restarts |
| `FIRSTSEEN_STORAGE_DIR` | Durable moderation state directory | Required in production when `DATABASE_URL` is unset |

> **Production persistence:** Set `DATABASE_URL` (e.g. a free Neon Postgres database) for durable submissions, signals, and approved trend overlays even on stateless containers without a persistent disk—or mount persistent storage and set `FIRSTSEEN_STORAGE_DIR`. GitHub PR mode (`GITHUB_TOKEN` + `GITHUB_REPO`) additionally preserves every approved trend change in Git.

---

## Useful Scripts

- `npm run dev` — Start Express + Vite development server with live `/api/*`, `/mcp`, `/data/*`, `/llms.txt`, and SPA routes.
- `npm run build` — Build Vite client bundle and emit static HTML, JSON exports, Relate seed, `llms.txt`, and `sitemap.xml` into `site/`.
- `npm start` — Run production Express server (`NODE_ENV=production tsx server.ts`).
- `npm run lint` — TypeScript strict check (`tsc --noEmit`).
- `npm test` — Run all unit and integration tests (`node:test` via `tsx`).
- `npm run check:data` — Validate all trend YAML records against rules `V01`–`V18`.
- `npm run check:links -- --include-fixtures` — Non-destructive link availability check across archive sources.
- `npm run mcp` — Start the local stdio MCP server (`POST /mcp` also serves the same tools over stateless Streamable HTTP when running `server.ts`). See [docs/mcp.md](docs/mcp.md).
- **Docker** — Build and run anywhere with `docker build -t firstseen . && docker run -p 3000:3000 firstseen`.

---

## Repository Layout

```text
data/
  config.yaml         # Platforms, canonical URL rules, embed templates, taxonomy
  trends/*.yaml       # Schema-validated cultural trend dossiers (CC BY 4.0)
rules/*.cypher        # 8 read-only openCypher rules powering Relate & UI
graph/                # Relate graph schema and seed artifacts
locales/*.json        # 6 auto-discovered UI locales (en, fr, es, pt, ar, ja)
src/
  schema/             # Single-source Zod V2 schemas & JSON Schema export
  core/               # Loader, URL normalizer, V01-V18 validator, static exporter
  graph/              # RelateBackend (@relate/relate-wasm) & parity ReferenceBackend
  submissions/        # SSRF-safe URL prober, rate limiter, auth, local/GitHub stores
  mcp/                # Stdio & Streamable HTTP (/mcp) MCP server
  web/                # React 19 + Tailwind v4 SPA, Relate WASM UI, Contribute & Moderation
tests/                # Node test suite covering schema, parity, locales, UI & submissions
docs/                 # Specification, submission guide, MCP docs, takedown policy
Dockerfile            # Portable Node 22 container image
```

---

## Tech Stack

- **Graph Database & Querying:** `@relate/relate-wasm` (`openCypher`)
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, `d3-geo`, `topojson-client`, `world-atlas`, `minisearch`
- **Backend & Validation:** Node.js 22, Express 5, Zod 4, `js-yaml`
- **Agent Protocols:** `@modelcontextprotocol/sdk` (stdio & Streamable HTTP `/mcp`) & browser WebMCP (`navigator.modelContext`)

---

## Licenses

- **Code:** MIT (`LICENSE`)
- **Archive Data (`data/`):** CC BY 4.0 (`data/LICENSE-DATA.md`)
