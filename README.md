# First Seen (`t₀`)

An open archive that traces the earliest documented public appearances of social media trends, how they spread across platforms and countries, and where attribution claims conflict.

> Editorial rule: First Seen records the earliest documented trace, not proof of invention.

## Use case

Online trends get reposted, remixed, and re-attributed quickly. Search results and AI summaries often point to the biggest viral repost instead of the earliest public post. First Seen lets anyone document and verify chronological evidence in a connected graph, while keeping the public reading experience simple and separating technical and machine-readable views for researchers and AI agents.

Who it is built for:

- **AI agents and crawlers:** `/llms.txt`, Schema.org `ClaimReview` JSON-LD, per-trend JSON (`/data/<id>.json`), REST endpoints (`/api/find-origin`, `/api/path-between`, `/api/related`, `/api/hubs`), an MCP server (stdio via `npm run mcp` and Streamable HTTP at `POST /mcp`), and browser `navigator.modelContext` expose verified provenance and bounded read-only graph queries, returning explicit `not_documented` statuses instead of guessing.
- **General public and non-technical contributors:** anyone can read clean chronological dossiers (without seeing Cypher or graph internals) and document a trend or report an earlier link with no GitHub account, no coding, and no YAML editing. Contributors can either send a quick **Express signal** (just a public link, a name or motif, and an approximate date) or use a guided form that generates IDs automatically, checks links live, explains errors in plain language, and runs Relate in the background to flag duplicates or earlier traces.
- **Researchers and experts:** each trend has a separate `/analysis/` workspace with the derivation graph, country diffusion map, conflicting claims, and a read-only `openCypher` inspector, alongside a global `/graph/` explorer for cross-trend hubs and recurring creators. All records are validated against rules `V01`–`V18` and exported as YAML and JSON.


The relationships that matter:
- `DERIVES_FROM` links remixes, adaptations, and reposts back to earlier clips.
- `POSTED_BY` and `BELONGS_TO` tie platform handles to creators and show when the same creator appears across multiple trends.
- `PART_OF`, `POSTED_ON`, and `DOCUMENTED_IN` track which platforms and countries a trend reached and when.
- `USES_MOTIF` connects different trends that share recurring cultural motifs.
- `ABOUT`, `MADE_BY`, and `CONTRADICTED_BY` attach attribution claims to the earlier posts that contradict them.

## How it uses Relate

- **Mode:** `in memory` at runtime (`@relate/relate-wasm` v1.3.0 in Node.js and browser WebAssembly), paired with a persisted `single file` store (`graph/firstseen.rl`) and seed script (`graph/firstseen.cypher`) in the repo.
- **Why this mode:** Running Relate in memory via WASM means the server, CLI, MCP endpoint, and browser UI all execute `openCypher` queries locally with no separate graph database process to install or host. The graph hydrates from validated YAML files on startup and reloads live when a curator approves a new submission. Every query rule in `rules/*.cypher` is also tested against a reference backend in `tests/parity.test.ts` so results stay consistent.
- **What the graph models:**
  - Nodes: `Trend`, `Content`, `Creator`, `Account`, `Platform`, `Country`, `Motif`, `Claim`
  - Relationships: `PART_OF`, `DERIVES_FROM`, `POSTED_ON`, `POSTED_BY`, `BELONGS_TO`, `DOCUMENTED_IN`, `USES_MOTIF`, `ABOUT`, `MADE_BY`, `CONTRADICTED_BY`
  - Queries (`rules/*.cypher`): `first_seen`, `path_to_country`, `lineage_confidence`, `conflicting_claims`, `platform_bridges`, `related_trends`, `cross_trend_hubs`, `recurring_creators`

## Setup and run

Requires **Node.js 22+** and **npm**. No external database or API keys are needed to run locally.

```bash
npm install
npm run lint
npm run check:data -- --include-fixtures
npm test
npm run dev
```

Open `http://localhost:3000`.

Things to check once it is running:
1. Open `/en/trend/renegade-dance/` for the public chronological view, then `/en/trend/renegade-dance/analysis/` for the derivation graph, diffusion map, conflicting claims, and read-only Cypher inspector.
2. Open `/en/graph/` to inspect cross-trend hubs, recurring creators, and paths between entities.
3. Open `/en/contribute/` (or click "Report an earlier trace" on any trend) to try both the **Express signal** and guided dossier modes: paste a public `https://` URL to trigger live reachability checks and real-time Relate WASM cross-checking.
4. Open `/en/moderation/` directly to set a local moderator passcode on first launch, review pending signals or dossiers, promote/approve a submission, and watch the live graph reload.

## Where the data lives

- `graph/firstseen.rl`: single-file Relate graph database committed in this repo.
- `graph/firstseen.cypher`: deterministic `openCypher` seed script for the archive.
- `data/trends/*.yaml`: source trend records (14 public trends plus 1 test fixture), validated against rules `V01`–`V18`.
- `rules/*.cypher`: the 8 read-only `openCypher` queries used by the backend, CLI, MCP server, and UI.
- `site/data/cypher-seed.json` and `site/data/rules.json`: build outputs from `npm run build` loaded by `@relate/relate-wasm` in the browser.
- Runtime queue and approved additions: stored in PostgreSQL (`firstseen_submissions`, `firstseen_signals`, `firstseen_published_trends`) when `DATABASE_URL` is set, or in `.firstseen-data/` (`FIRSTSEEN_STORAGE_DIR`) locally. Approved records in Postgres are synced back and reloaded into the Relate graph on startup.

## Moderation and security

- Direct-URL moderation (`/en/moderation/`, hidden from public navigation) uses scrypt-hashed passcodes and HMAC-SHA256 bearer tokens.
- Submissions use SSRF-safe URL probing (`POST /api/check-url`), sliding-window rate limiting, honeypot checks, and optional Cloudflare Turnstile.
- When `GITHUB_TOKEN` and `GITHUB_REPO` are configured, curation can open and merge single-file GitHub PRs backed by an atomic operation manifest. When omitted, moderation runs cleanly against PostgreSQL (`DATABASE_URL`) or local storage without touching GitHub.

## Environment variables

See `.env.example` for the full list. Locally, none are required.

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `PORT` | HTTP server port | `3000` |
| `SITE_URL` | Public base URL for canonical links and sitemaps | `http://localhost:3000/` |
| `DATABASE_URL` | PostgreSQL connection string (e.g. Neon) for persistent queues and approved overlays | Unset (uses local files) |
| `MODERATION_ADMIN_SECRET` | Static moderator passcode | Required in production |
| `MODERATION_SESSION_SECRET` | Secret key used to sign moderator tokens | Required in production |
| `FIRSTSEEN_STORAGE_DIR` | Directory for local queue files | Required in production only if `DATABASE_URL` is unset |
| `GITHUB_TOKEN` | GitHub PAT with `contents` and `pull_requests` write access | Unset (local/Postgres queue mode) |
| `GITHUB_REPO` | Target `owner/repo` for submission PRs | Parsed from `data/config.yaml` |
| `GITHUB_BASE_BRANCH` | Base branch for PRs | Repo default branch |
| `TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key | Optional |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret key | Required if site key is set |
| `FIRSTSEEN_FIXTURES` | Set to `1` to include `demo-dance` fixture | Off |

## Scripts and Docker

- `npm run dev`: Express + Vite dev server (`/api/*`, `/mcp`, `/data/*`, SPA routes).
- `npm run build`: build frontend and emit static site, JSON exports, and Relate seed into `site/`.
- `npm start`: run production Express server (`NODE_ENV=production tsx server.ts`).
- `npm run lint`: run `tsc --noEmit`.
- `npm test`: run the `node:test` suite via `tsx`.
- `npm run check:data`: validate all trend YAML files (`V01`–`V18`).
- `npm run check:links -- --include-fixtures`: check source URLs in trend files.
- `npm run mcp`: start stdio MCP server (`POST /mcp` exposes the same tools over HTTP; see [docs/mcp.md](docs/mcp.md)).
- Docker: `docker build -t firstseen . && docker run -p 3000:3000 firstseen`.

## Repository layout

```text
data/          config.yaml and trend dossiers (data/trends/*.yaml)
rules/         8 read-only openCypher rules
graph/         firstseen.rl and firstseen.cypher
locales/       6 UI translations (en, fr, es, pt, ar, ja)
src/
  schema/      Zod schemas and JSON Schema export
  core/        loader, URL normalizer, V01-V18 validator, static exporter
  graph/       RelateBackend (@relate/relate-wasm) and ReferenceBackend
  submissions/ URL prober, rate limiter, auth, local/Postgres/GitHub stores
  mcp/         stdio and Streamable HTTP (/mcp) MCP server
  web/         React 19 + Tailwind v4 SPA and Relate WASM UI
tests/         test suite (schema, parity, locales, UI, submissions, Postgres)
docs/          spec, submission guide, MCP docs, takedown policy
```

## Licenses

- Code: MIT (`LICENSE`)
- Archive data (`data/`): CC BY 4.0 (`data/LICENSE-DATA.md`)
