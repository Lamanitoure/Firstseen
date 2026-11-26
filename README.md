# First Seen

**Open archive tracing the first documented appearance and geographic/platform propagation of cultural trends — with verifiable public sources and explicit handling of conflicting claims.**

> Editorial rule: First Seen states **"first documented trace"**, never **"inventor"** or **"creator proven"**.

## Highlights

- **Zero hardcoding:** Platforms, URL canonicalization rules, `embed_template`, and taxonomy live in `data/config.yaml`; languages are auto-discovered from `locales/*.json`; countries use ISO 3166-1 alpha-2 validated and localized via `Intl.DisplayNames` with `world-atlas` TopoJSON projection.
- **Single-source Zod schema (`src/schema/`):** Drives TypeScript types, runtime validation (`V01`–`V18`), JSON Schema export, and the full V2 in-browser Contribution Builder.
- **Relate graph engine at the core:** Six Cypher rules in `rules/*.cypher` backed by `@relate/relate-wasm` power static exports, APIs, MCP/WebMCP, the **Global Connected Graph** (`/<lang>/graph/`), and live story-synchronized openCypher inspection, verified 100% against `ReferenceBackend` (`tests/parity.test.ts`).
- **Modern editorial web app:** Local fuzzy search (`MiniSearch`) + canonical URL lookup, Privacy-Facade Media previews with archive fallbacks, synchronized Timeline ↔ Propagation DAG ↔ `d3-geo` TopoJSON Diffusion Map, and side-by-side "Two versions exist" comparator.
- **5-layer AI readability:** Pre-rendered locale HTML, Schema.org `WebPage` + `ClaimReview` JSON-LD, `/data/*.json` + `/data/rules.json` + `/data/cypher-seed.json` + `/llms.txt` + `sitemap.xml`, stdio MCP server (`src/mcp/server.ts`), and browser WebMCP (`navigator.modelContext`).

## Quick Start

```bash
npm install
npm run lint
npm run check:data -- --include-fixtures
npm test
npm run dev
```

Open `http://localhost:3000`.

## Useful Commands

- `npm run build` — Build Vite client bundle and emit static/AI artifacts in `site/`.
- `npm run check:links -- --include-fixtures` — Non-destructive HTTP availability check across documented links.
- `npm run mcp` — Start the local stdio MCP server (`find_origin`, `path_between`, `related_trends`).

## Licenses

- Code: **MIT** (`LICENSE`)
- Data: **CC BY 4.0** (`data/LICENSE-DATA.md`)
