# First Seen — V2 Architecture & Specification

Open archive tracing the **first documented appearance** and geographic/platform propagation of cultural trends (dances, sounds, challenges, memes), with verifiable sources and explicit handling of conflicting origin claims.

---

## 1. Engineering & Editorial Rules

### S0 — Engineering rules

1. **No god objects, no hardcoding, no bricolage.** Keep modules small, cohesive, and single-responsibility.
2. **Zero hardcoded domain lists.** Never hardcode country lists, language lists, platform lists, or taxonomy labels in application code. All platforms, taxonomy definitions, and defaults live in `data/config.yaml`; active languages are auto-discovered from `locales/*.json`; countries use ISO 3166-1 alpha-2 with localized display names via standard `Intl.DisplayNames`.
3. **Single source of truth for schemas.** All data structures are defined once with Zod in `src/schema/`. TypeScript types, runtime validation, and JSON Schema exports derive from that single definition.
4. **Unified TypeScript codebase.** Validation, canonical URL normalization, reference graph logic, web rendering, static/AI exports, and the MCP server share one TypeScript codebase (Node.js 22+). Never duplicate domain algorithms across two languages.
5. **Never invent Relate APIs.** Interact with Relate strictly through verified capabilities documented in `docs/relate-notes.md`, encapsulated behind `src/graph/relate.ts`.
6. **Editorial & ethical invariants.**
   - Always state **"first documented trace"**, never **"inventor"** or **"creator proven"**.
   - **Never scrape platforms.** Every fact is human-curated from public sources.
   - **Identity privacy:** linking multiple accounts to one creator requires an explicit public `identity_source` URL (enforced by the validator).
   - **Zero hallucinations:** unknown trends or missing country paths must return explicit `not_documented` / `not_documented_in_country` statuses.
   - **Client privacy:** search queries and link lookups run locally in the browser; nothing is sent to external trackers or analytics.
7. **Visible text isolation.** UI copy comes strictly from `locales/<lang>.json` with fallback to `default_locale`.

---

## 2. Specification

### S1 — Product & Scope

First Seen is a modern, AI-readable open archive that documents where trends come from, how they travelled across countries and platforms, and what conflicting origin claims exist.

**Core capabilities:**
- **Instant local exploration & lookup:** fuzzy multi-language search (names, aliases, creators), canonical URL lookup across platform shortlinks/domains, and archive filtering by kind, country, platform, certainty, and conflict status.
- **Reader and expert surfaces:**
  - The public story is an editorial chronology with **privacy-facade media previews** (thumbnails, click-to-load video/embeds via privacy-enhanced domains, availability badges, and Wayback/Perma archive fallbacks when originals disappear).
  - A distinct, non-indexed analysis route holds the synchronized **interactive propagation graph**, **TopoJSON/d3-geo SVG geographic diffusion map**, competing-claim comparison, and Relate openCypher inspector. The dedicated **Global Connected Graph** (`/<lang>/graph/`) shows cross-trend motifs, creators, countries, platforms, and competing claims.
- **Guided Contribution Builder (V2):** schema-validated multi-creator, multi-step DAG, media, multi-source, and competing-claims browser form that submits a reviewable proposal to the moderation queue. Contributors receive a private tracking link; no raw YAML editing or GitHub account is required.
- **AI & Agent Readability (5 layers):**
  1. Pre-rendered / SSR HTML pages readable without JavaScript.
  2. Schema.org JSON-LD (`WebPage` + `ClaimReview` for conflicting claims) and embedded structured JSON.
  3. Public `/data/<trend-id>.json`, `/data/index.json`, `/data/rules.json`, `/data/cypher-seed.json`, `/llms.txt`, `sitemap.xml`, and `robots.txt`.
  4. Local MCP server (`stdio`) exposing `find_origin`, `path_between`, and `related_trends`.
  5. Browser **WebMCP** (`navigator.modelContext`) registering the same three query tools directly in the page via the shared Relate WASM runtime.

**Explicitly out of scope:**
- Automated scraping of social platforms.
- User accounts, login walls, comments, or write-enabled remote databases.
- Generative AI inventing, summarizing, or guessing unverified facts.
- Third-party analytics or tracking scripts.

### S2 — Repository Layout

```text
first-seen/
  README.md  LICENSE  CONTRIBUTING.md  CODE_OF_CONDUCT.md  PROGRESS.md
  package.json  tsconfig.json  vite.config.ts  .env.example  .gitignore
  docs/
    SPEC.md  relate-notes.md  mcp.md  for-agents.md  takedown.md  submission.md
  data/
    config.yaml          # default_locale, platforms + URL rules, taxonomy definitions
    LICENSE-DATA.md
    creators.yaml        # optional shared cross-trend creator registry
    trends/
      _TEMPLATE.yaml
      <trend-id>.yaml
  locales/
    <lang>.json          # auto-discovered (e.g. en.json, fr.json, es.json...)
  rules/
    first_seen.cypher
    path_to_country.cypher
    lineage_confidence.cypher
    conflicting_claims.cypher
    platform_bridges.cypher
    related_trends.cypher
  graph/
    firstseen.cypher     # deterministic Cypher seed generated from Relate builder
    firstseen.rl         # native Relate single-file graph (regenerated when relate CLI is installed)
  src/
    schema/              # Zod schemas + JSON Schema export (single source of truth)
    core/                # config, normalize, loader, validator, reference, export, answers
    graph/               # relate.ts adapter, relate-node.ts, builder.ts, queries.ts
    mcp/                 # server.ts (@modelcontextprotocol/sdk)
    cli/                 # check-data.ts, check-links.ts, build.ts
    web/                 # React/Vite app + Global Graph + WebMCP + TopoJSON map/DAG UI
  site/                  # generated static output (/<lang>/, /data/, llms.txt, sitemap.xml)
  tests/                 # node:test suite (schema, normalize, parity, locales, answers, refactor)
  .github/
    workflows/           # ci.yml, pages.yml
    ISSUE_TEMPLATE/      # document-a-trend.yml, correction-or-removal.yml
```

### S3 — Data Model, Config & Validation (Zero Hardcoding)

#### 3.1 `data/config.yaml`
Central declarative registry replacing hardcoded constants:
- `default_locale`: default language code (e.g. `"en"`).
- `interpretation`: `"first documented trace, not proof of invention"`.
- `license`: `"CC-BY-4.0"`.
- `platforms[]`: `{ id, name, hosts[], canonical_rules?, embed_template? }` (TikTok, Instagram, YouTube, X, Facebook, Snapchat, etc. — extensible in YAML without touching code).
  - `canonical_rules`: alias hosts (`youtu.be` -> `youtube.com/watch`, `twitter.com` -> `x.com`, `m.tiktok.com` -> `tiktok.com`) and significant query parameters to keep (e.g. `["v"]` on YouTube).
- `taxonomy`:
  - `kinds[]`: e.g. `dance`, `sound`, `challenge`, `meme`, `format` (each with `id` and `i18n_key`).
  - `certainty_levels[]`: ordered by strength (`documented` rank 3, `probable` rank 2, `to_confirm` rank 1) so the graph can compute weakest-link lineage confidence.
  - `date_precision[]`: `day`, `month`, `year`.
  - `derive_types[]`: `copy`, `remix`, `duet`, `reply`, `inspiration`.
  - `country_meaning[]`: `documented_in`, `creator_based`.
  - `availability_statuses[]`: `available`, `deleted`, `private`, `geo_blocked`, `unknown`.
  - `source_kinds[]`: `press`, `archive`, `platform_post`, `interview`, `research`.

#### 3.2 Countries & Languages
- **Countries:** No static `countries.yaml`. Validated dynamically against standard **ISO 3166-1 alpha-2** codes. Localized country names are generated at build/runtime via `Intl.DisplayNames([lang], { type: "region" })`.
- **Languages:** Discovered dynamically by scanning `locales/*.json`. Localized fields (`Record<string, string>`) require a non-empty entry for `default_locale` and fall back to `default_locale` for any missing translation.

#### 3.3 Trend Schema (`data/trends/<trend-id>.yaml`)
- Top-level: `id` (kebab-case), `fixture?` (boolean), `kind` (from config), `names` (`Record<lang, string>`), `name_origin_locale` (a required key in `names`; its value is the stable archival challenge name), `aliases?` (`string[]`), `summary` (`Record<lang, string>`), `motifs?` (`string[]`, shared cross-trend motifs like `sound:amapiano-log-drum`), `creators[]`, `contents[]`, `claims[]`.
- `creators[]`: `{ id, ref?, display, identity_source? }` (if a creator owns >1 distinct account across contents, `identity_source` HTTPS URL is mandatory).
- `contents[]`:
  - `id`, `title` (localized), `description?` (localized)
  - `platform` (from config), `account`, `creator` (id)
  - `published` (quoted `"YYYY-MM-DD"`), `date_precision`
  - `country` (ISO 3166-1 alpha-2 or `null`), `country_meaning` (required when `country` is set)
  - `url` (`https://`), `availability` (`available | deleted | private | geo_blocked | unknown`), `archive_url?` (`https://`)
  - `media?`: `{ type: "video" | "audio" | "image" | "embed", video_url?, embed_url?, visual?: { preferred: "platform_thumbnail" | "illustration", platform_thumbnail_url?, illustration_url? }, duration_sec? }` (all URLs `https://`; an illustration preference requires `illustration_url`). Legacy `thumbnail_url` remains readable for existing records.
  - `derives_from`: `Array<{ id: string, type: DeriveType, note?: Record<lang, string> }>` (supports multi-parent DAGs; empty `[]` for root items)
  - `certainty` (from config)
  - `sources[]`: non-empty array of `{ url, title?, publisher?, kind?, retrieved }` (all URLs `https://`, dates `"YYYY-MM-DD"`)
- `claims[]`:
  - `id`, `by` (creator id), `text` (localized), `sources[]` (non-empty `https://` sources), `contradicted_by[]` (content ids), `certainty`.

#### 3.4 Validation Codes (`V01`–`V18`)
Derived from the Zod schema + graph/editorial invariants:
- `V01` malformed mapping / missing required section
- `V02` invalid trend `id` or unknown `kind`
- `V03` missing `default_locale` text in `names` or `summary`
- `V04` duplicate `id` within `creators`, `contents`, or `claims`
- `V05` unknown `platform` (not in `data/config.yaml`)
- `V06` unknown `creator` reference
- `V07` invalid date format (`YYYY-MM-DD`) or `date_precision`
- `V08` invalid ISO 3166-1 `country` or missing `country_meaning`
- `V09` non-HTTPS URL (`url`, `archive_url`, `media.*`, `sources[].url`)
- `V10` unknown `certainty`
- `V11` invalid `derives_from` target (missing or self-reference) or unknown `derive_type`
- `V12` derived content `published` earlier than any of its parents
- `V13` cycle in `derives_from` DAG
- `V14` invalid claim structure or unknown `contradicted_by` content id
- `V15` empty `contents`
- `V16` multi-account creator missing public `identity_source` URL
- `V17` invalid `availability` status or missing `sources[]` on content
- `V18` duplicate canonical content URL across different trends

### S4 — Graph Model & Relate Cypher Rules

**Nodes:**
- `Trend` (`id`, `kind`, `name_original`)
- `Content` (`uid`, `id`, `title_default`, `published`, `date_precision`, `certainty`, `certainty_rank`, `availability`, `url`, `archive_url`)
- `Creator` (`uid`, `id`, `display`, `global_ref`) — merged across trends when `ref` matches
- `Account` (`uid` = `<platform>:<handle>`, `platform`, `handle`)
- `Platform` (`id`, `name`)
- `Country` (`code`)
- `Claim` (`uid`, `id`, `certainty`, `text_default`)
- `Motif` (`id`) — shared sound/movement/format motif connecting multiple trends

**Edges:**
- `(Content)-[:PART_OF]->(Trend)`
- `(Content)-[:POSTED_ON]->(Platform)`
- `(Content)-[:POSTED_BY]->(Account)`
- `(Account)-[:BELONGS_TO {identity_source}]->(Creator)`
- `(Content)-[:DERIVES_FROM {type}]->(Content)` (DAG)
- `(Content)-[:DOCUMENTED_IN]->(Country)`
- `(Trend)-[:USES_MOTIF]->(Motif)`
- `(Claim)-[:ABOUT]->(Trend)`
- `(Claim)-[:MADE_BY]->(Creator)`
- `(Claim)-[:CONTRADICTED_BY]->(Content)`

**Cypher Rules (`rules/*.cypher`) & Pure TypeScript Parity:**
Every Cypher rule has an exact TypeScript twin in `src/core/reference.ts`; parity tests verify both return identical results:
1. `first_seen`: earliest `Content` in the trend ordered by `(published ASC, id ASC)`.
2. `path_to_country`: earliest `Content` documented in `country`, traversing `DERIVES_FROM*0..10` to root(s) in the DAG.
3. `lineage_confidence`: evaluates the derivation path to `country`, returning the **weakest certainty rank** along the chain and the ratio of `available` or archived links.
4. `conflicting_claims`: claims with explicit `CONTRADICTED_BY` edges **plus** structural conflicts (claims whose creator has no content as early as the trend's `first_seen` content).
5. `platform_bridges`: pairs `(child)-[:DERIVES_FROM]->(parent)` where `country` or `platform` changes, highlighting who/what carried a trend across borders or platforms.
6. `related_trends`: trends connected via shared `Motif`, `Creator`, or `Account`.

### S5 — Outputs, Public API & Link Normalization

- **Canonical URL normalization (`src/core/normalize.ts`):**
  Driven by `data/config.yaml` platform rules: trims whitespace, rejects spaces/missing TLD, normalizes scheme (`https://`), lowercases host, strips `www.`/`m.`, maps alias domains (e.g. `youtu.be/<id>` → `youtube.com/watch?v=<id>`, `twitter.com` → `x.com`), drops tracking query params while preserving significant params declared per platform, strips hash fragments and trailing slashes.
- **Static & AI-ready artifacts (`site/`):**
  - `/data/<trend-id>.json`: full language-neutral trend payload (including `first_seen`, `journey`, `contents`, `claims`, `confidence_summary`, `bridges`, `meta`).
  - `/data/index.json`: `schema_version`, `locales`, `trends[]` (with `names`, `name_origin_locale`, `aliases`, `kind`, `first_country`, `countries_count`, `has_conflict`, `thumbnail_url`), `urls` (`canonical_url -> trend_id`).
  - `/llms.txt`: concise machine-readable index for AI agents pointing to `/data/index.json`, per-trend JSON endpoints, and `ClaimReview` semantics.
  - `/<lang>/index.html`, `/<lang>/trend/<id>/index.html`, `/<lang>/trend/<id>/analysis/index.html`, `/index.html`, `sitemap.xml`, `robots.txt`. Analysis pages are `noindex,follow` and canonicalize to their public dossier.
- **Server API routes (Express on port 3000):**
  - `GET /api/health`
  - `GET /api/trends`
  - `GET /api/find-origin?q=...&lang=...`
  - `GET /api/path-between?q=...&country=...&lang=...`
  - `GET /api/related?trend=...`

### S6 — Modern Web UX & Frontend Architecture

- **Editorial visual identity:** warm archival paper `#FBF9F5`, deep ink `#181715`, lapis `#1E4D7B`, forest `#1F5E3B`, ochre `#9A4315`, `Fraunces` + `Plus Jakarta Sans` + `IBM Plex Mono`, accessible contrast and keyboard focus, zero external trackers.
- **Home Explorer (`/<lang>/`):**
  - Instant local fuzzy search (matching names, aliases, creators, and canonical pasted URLs) with zero server leakage.
  - Filter controls by `kind`, `platform`, `country`, `certainty`, and `conflicting claims`.
  - Visual trend cards showing origin metadata, country reach count, and conflict indicator.
- **Global Relate Connected Graph (`/<lang>/graph/`):**
  - Interactive connected provenance graph across all trends, shared motifs, cross-trend creators, countries, platforms, and competing claims, paired with a live node provenance inspector and read-only openCypher console.
- **Public Story Page (`/<lang>/trend/<id>/`):**
  - **Privacy-Facade Media Player:** renders an official platform thumbnail by default, or a curator-selected alternative illustration, with title, duration, and availability badge (`available` / `deleted` + `archive_url` fallback); loads third-party video/embeds only on explicit user click (`youtube-nocookie.com` driven by `data/config.yaml`).
  - **Reading-first chronology:** dates, places, concise context, and essential sources without graph controls, certainty terminology, Cypher, or competing-claim machinery.
  - **Share Card:** clean Canvas/PNG social card export with trend title, origin trace, countries, and disclaimer.
- **Trend Analysis Workspace (`/<lang>/trend/<id>/analysis/`):**
  - **Synchronized Views:** Editorial chronological **Timeline** ↔ **Interactive Propagation Graph** (DAG nodes colored by certainty/conflict, clickable to inspect proofs) ↔ **TopoJSON/d3-geo SVG Diffusion Map** showing country-to-country arcs and dynamic projected centroids.
  - **Two Versions Exist:** side-by-side comparison of the earliest documented trace vs competing claims, dates, and contradicting evidence.
  - **Synchronized Relate openCypher Inspector:** read-only inspector powered by `@relate/relate-wasm` and `rules/*.cypher`, automatically syncing with selected countries, bridges, conflicts, and related trends.
- **Guided Contribution Builder V2 (`/<lang>/contribute/`):**
  - Client-side V2 form (multi-creator with `ref`/`identity_source`, multi-step DAG with media/sources, competing claims) validated in real time by the shared Zod schema with localized `V01`–`V18` messages; submits a proposal to moderation and returns a private status link.

### S7 — AI Readability, MCP & WebMCP

- **Strict honesty contract:** every MCP, WebMCP, and REST answer carries `status` (`documented` | `not_documented` | `not_documented_in_country`), `sources`, `certainty`, `last_verified`, `license`, `permalink`, and `interpretation`.
- **Schema.org JSON-LD:** `WebPage` + `ClaimReview` markup on conflicting origin claims.
- **Local MCP Server (`src/mcp/server.ts`):** official `@modelcontextprotocol/sdk` over `stdio`, exposing `find_origin`, `path_between`, and `related_trends` backed by the Relate graph (`RelateBackend` with `ReferenceBackend` parity).
- **Browser WebMCP (`src/web/webmcp.ts`):** registers `find_origin`, `path_between`, and `related_trends` on `navigator.modelContext` backed by the shared `@relate/relate-wasm` runtime when supported by the user's browser/agent. It is dynamically loaded only for compatible agent browsers, never presented as public reader UI.

### S8 — Safety, Privacy & Licences

- Public sourced information only; no platform scraping; no storage of raw copyrighted media files (links + metadata + optional privacy-facade embeds only).
- Mandatory `identity_source` when linking multiple accounts to one creator.
- Takedown & correction policy (`docs/takedown.md` + public contribution flow).
- Code license: **MIT**. Data license: **CC BY 4.0**. Declare AI coding assistance transparently in hackathon submission.

### S9 — Contest Facts (Relate by Neo4j Hackathon)

- Devpost hackathon deadline: **2026-12-11 18:00 Pacific** (target submission **2026-12-10**).
- Public GitHub repo with topic `relate`, open license, setup instructions, demo video (≤ 2 min), Relate mode **single file** (`graph/firstseen.rl`), AI use declaration.
- Five equally weighted criteria: **Creativity, Usefulness, Completeness, Clarity, Effective use of Relate**.

### S10 — Fact Sheet Format (Human Input for Real Trends)

Every field is provided (`none` when absent); never invent values:

```text
TREND: <english name> | <french name> | <kind> | <aliases comma-separated or none>
MOTIFS: <comma-separated shared motif ids or none>
SUMMARY: <en summary> | <fr summary or none>
CREATORS: p1 = <display> [| ref:<global-id> | identity_source:<https://... or none>]
CONTENT c1:
  TITLE: <en title> | <fr title or none>
  DESCRIPTION: <en description or none> | <fr description or none>
  META: <platform> | <account> | <creator id> | <YYYY-MM-DD> | <day|month|year> | <ISO country or none> | <documented_in|creator_based|none>
  LINK: <https://...> | <available|deleted|private|geo_blocked> | <archive_url or none>
  MEDIA: <video|audio|image|embed|none> | <video_or_embed_url or none> | <thumbnail_url or none>
  DERIVES: <parent_id:type (comma-separated) or none>
  CERTAINTY: <documented|probable|to_confirm>
  SOURCES: <url> ; <kind> ; <YYYY-MM-DD retrieved> [| ...]
CLAIM k1: <creator id> | <en text> | <fr text or none> | <https://source> | <contradicted by cN,... or none> | <certainty>
```

---

## 3. Task Index

- **Phase 1 — Foundation & Relate Adapter:** `T1.1` Unified TypeScript project setup · `T1.2` Relate single-file & `@relate/relate-wasm` adapter verification.
- **Phase 2 — Config-Driven Schema & Data Core:** `T2.1` `data/config.yaml` & dynamic ISO/i18n helpers · `T2.2` Zod single-source schema & JSON Schema · `T2.3` Canonical URL normalizer · `T2.4` YAML loader, validator (`check-data`) & link integrity (`check-links`) · `T2.5` Rich demo fixture & `_TEMPLATE.yaml`.
- **Phase 3 — Relate Graph & Cypher Engine:** `T3.1` Graph builder (DAG, Motifs, cross-trend Creators) · `T3.2` Cypher rules (`rules/*.cypher`) · `T3.3` TypeScript reference & Relate parity tests · `T3.4` Unified `answers` service.
- **Phase 4 — Modern Web App, AI Outputs & UX:** `T4.1` Auto-discovered `locales/*.json` & parity test · `T4.2` Static/SSR build (`site/`, `/data/*.json`, `llms.txt`, `ClaimReview` JSON-LD, `sitemap.xml`) · `T4.3` Home explorer (fuzzy local search & filters) · `T4.4` Story page (Privacy Media Facade, Timeline ↔ Interactive Graph ↔ Geo SVG Map, Two Versions comparator) · `T4.5` In-browser Cypher Explorer (`@relate/relate-wasm`) & WebMCP · `T4.6` Guided Contribution Builder & Share Card PNG/OG export.
- **Phase 5 — MCP, Server & Docs:** `T5.1` Express server & TypeScript MCP server (`stdio`) · `T5.2` CI, GitHub Pages & Issue forms · `T5.3` Documentation (`README`, `CONTRIBUTING`, `takedown`, `mcp`, `for-agents`).
- **Phase 6 — Real Data & Submission:** `T6.1` Curate real trend files from fact sheets · `T6.2` Production build without demo fixture · `T6.3` Hackathon submission draft.

---

## 4. Implementation Tasks

### T1.1 — Unified TypeScript project setup

**READ:** S0, S2.
**Goal:** Establish a clean TypeScript + Node.js 22 workspace (Vite + React + Express + Zod + Vitest) running on port `3000` (`0.0.0.0`).
**Do:** Configure `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, and `.env.example`. Remove legacy Python scaffolding once ported.
**Check:** `npm run lint` and `npm test` execute cleanly.

### T1.2 — Relate single-file & WASM adapter verification

**READ:** S0, S4, `docs/relate-notes.md`.
**Goal:** Encapsulate all Relate interactions in `src/graph/relate.ts` and verify loading/querying with `@relate/relate-wasm` and `graph/firstseen.rl` compatibility.
**Check:** Adapter self-test creates nodes/edges, executes parameterized Cypher, and passes in `vitest`.

### T2.1 — Config registry & dynamic ISO/i18n helpers

**READ:** S0, S3.1, S3.2.
**Goal:** Create `data/config.yaml` (default locale, platforms with canonical URL rules and privacy embed templates, full taxonomy) and helpers that discover `locales/*.json` and resolve ISO 3166-1 country names via `Intl.DisplayNames` with zero hardcoded lists.
**Check:** Unit tests confirm adding a locale file or platform entry requires zero code edits, and any valid ISO 3166-1 alpha-2 code resolves cleanly.

### T2.2 — Single-source Zod schema & JSON Schema export

**READ:** S3.3, S3.4.
**Goal:** Implement `src/schema/` as the single source of truth for config, trends, creators, contents (title, description, media, availability, archive_url, multi-parent DAG `derives_from`, multiple `sources`), and claims.
**Check:** Schema tests verify valid fixtures pass and `V01`–`V18` invariants produce clear structured errors.

### T2.3 — Canonical platform-aware URL normalizer

**READ:** S5.
**Goal:** Implement `src/core/normalize.ts` driven by `data/config.yaml` canonical rules (`youtu.be`, `twitter.com` → `x.com`, `m.tiktok.com`, preserved query params, tracking stripping).
**Check:** Unit tests cover standard URLs, shortlinks, host aliases, query preservation, and invalid strings.

### T2.4 — YAML loader, validator CLI & link checker

**READ:** S3.4.
**Goal:** Implement `src/core/loader.ts`, `src/core/validator.ts` (including DAG cycle detection and `V16` `identity_source` check), `src/cli/check-data.ts`, and `src/cli/check-links.ts` (non-destructive HTTP availability check).
**Check:** `npm run check:data -- --include-fixtures` reports 0 errors.

### T2.5 — Rich demo fixture & contributor template

**READ:** S3.3.
**Goal:** Upgrade `data/trends/demo-dance.yaml` and `data/trends/_TEMPLATE.yaml` to the V2 schema (titles, descriptions, privacy-safe media metadata, availability + archive URL, multi-source proofs, DAG derivation, conflicting claim). Remove obsolete `data/countries.yaml` and `data/platforms.yaml`.
**Check:** `npm run check:data -- --include-fixtures` passes with 0 errors.

### T3.1 — Relate graph builder

**READ:** S4.
**Goal:** Implement `src/graph/builder.ts` to populate `Trend`, `Content`, `Creator` (merged on `ref`), `Account`, `Platform`, `Country`, `Claim`, and `Motif` nodes plus all typed DAG and conflict relationships.
**Check:** Graph build on fixture yields expected node and edge counts.

### T3.2 — Cypher rules suite

**READ:** S4.
**Goal:** Write the 6 Cypher rules in `rules/`: `first_seen.cypher`, `path_to_country.cypher`, `lineage_confidence.cypher`, `conflicting_claims.cypher`, `platform_bridges.cypher`, `related_trends.cypher`.
**Check:** All 6 queries execute against the built fixture graph without errors.

### T3.3 — Pure TypeScript reference & Relate parity tests

**READ:** S4.
**Goal:** Implement `src/core/reference.ts` and parity tests proving `RelateBackend` and `ReferenceBackend` return identical results across all 6 rules.
**Check:** Parity test suite passes 100%.

### T3.4 — Unified answers service

**READ:** S7.
**Goal:** Implement `src/core/answers.ts` (`findTrend` across names + aliases, `findOrigin`, `pathBetween`, `relatedTrends`) enforcing `not_documented` / `not_documented_in_country` and carrying sources, certainty, lineage confidence, and `interpretation`.
**Check:** Answer contract tests pass.

### T4.1 — Auto-discovered locales

**READ:** S0, S3.2.
**Goal:** Populate `locales/en.json` and `locales/fr.json` covering all UI keys (home explorer, filters, story timeline, media/availability, geo map, graph inspector, conflict comparator, guided contributor form, footer) plus dynamic locale parity test.
**Check:** Locale parity test verifies every `locales/*.json` has non-empty strings matching `default_locale` keys.

### T4.2 — Static/AI build pipeline

**READ:** S5, S7.
**Goal:** Implement `src/cli/build.ts` to emit pre-rendered HTML per discovered locale, Schema.org `WebPage` + `ClaimReview` JSON-LD, `/data/<id>.json`, `/data/index.json`, `/llms.txt`, `sitemap.xml`, `robots.txt`, and `graph/firstseen.rl`.
**Check:** `npm run build` generates all expected static and AI-readable outputs cleanly.

### T4.3 — Home explorer UI

**READ:** S6.
**Goal:** Build the Home Explorer with instant local fuzzy search (name, alias, creator, canonical URL), filters (kind, platform, country, certainty, conflict), and visual trend cards.
**Check:** Browser check confirms filtering, fuzzy matching, canonical URL lookup, and honest unknown-trend state.

### T4.4 — Story page: Media Facade, Graph, Geo Map & Conflict Comparator

**READ:** S6.
**Goal:** Build a reading-first public Story Page with privacy-facade media/video preview + availability/archive fallback, plus a distinct Analysis Workspace with synchronized Timeline ↔ Interactive DAG Propagation Graph ↔ SVG Geo Diffusion Map and the side-by-side "Two versions exist" comparator.
**Check:** Browser check verifies zero third-party embed loads prior to click, public route isolation from analysis controls, synchronized country highlight, and conflict rendering in Analysis.

### T4.5 — In-browser Cypher Explorer & WebMCP

**READ:** S1, S7.
**Goal:** Add the Analysis Workspace’s read-only Cypher Explorer powered by `@relate/relate-wasm`, and register `find_origin` + `path_between` via `navigator.modelContext` (WebMCP).
**Check:** Read-only Cypher queries run cleanly in Analysis, and WebMCP registration succeeds when `navigator.modelContext` is present without loading the agent module for ordinary readers.

### T4.6 — Guided Contribution Builder & Share Card export

**READ:** S6.
**Goal:** Build the schema-validated Contribution Builder (`/contribute`) that submits reviewable proposals and provides private status tracking, plus clean SVG/PNG Share Card & OpenGraph card generation.
**Check:** Invalid inputs surface `Vxx` messages inline; valid forms enter the moderation queue and expose only a private status link; Share Card downloads PNG cleanly.

### T5.1 — Express server & TypeScript MCP server

**READ:** S5, S7.
**Goal:** Implement `server.ts` (Express serving built site + `/api/*` endpoints on `0.0.0.0:3000`) and `src/mcp/server.ts` (`stdio` MCP server using `@modelcontextprotocol/sdk`).
**Check:** Live HTTP endpoints and MCP tool calls (`find_origin`, `path_between`, `related_trends`) return contract-compliant JSON.

### T5.2 — CI, Pages deployment & Issue templates

**READ:** S2.
**Goal:** Create `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and updated `.github/ISSUE_TEMPLATE/` YAML forms matching the V2 fields.
**Check:** Workflow and template YAML files parse cleanly and CI runs `check:data`, `test`, and `build`.

### T5.3 — Project & Agent documentation

**READ:** S7, S8.
**Goal:** Write `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `docs/takedown.md`, `docs/mcp.md`, and `docs/for-agents.md` reflecting V2 architecture, Relate usage, and ethical rules.
**Check:** All documented commands execute as written.

### T6.1 — Real trend curation from fact sheets

**READ:** S3.3, S10.
**Goal:** Author real, public, multi-country trend YAML files from user-provided S10 fact sheets (never inventing unverified values).
**Check:** `npm run check:data` (without fixtures) passes with 0 errors.

### T6.2 — Production build without demo fixture

**READ:** S5.
**Goal:** Build production site and Relate graph excluding `fixture: true` trends and verify every page against its public sources.
**Check:** `demo-dance` is absent from production `site/data/index.json` and all real trend pages pass verification.

### T6.3 — Hackathon submission text

**READ:** S9.
**Goal:** Write `docs/submission.md` covering title, tagline, problem/solution, Relate single-file + WASM usage, tools, AI declaration, setup, and 2-minute demo script.
**Check:** Every claim in `docs/submission.md` is verifiable in the repository.
