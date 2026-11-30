# First Seen — Hackathon Submission

**Contest:** Relate by Neo4j Hackathon (Devpost)  
**Project Name:** First Seen  
**Tagline:** Open, source-verified provenance archive tracing where cultural trends first appeared and how they travelled across borders and platforms — backed by Relate.

---

## 1. The Problem

Online dances, sounds, challenges, and memes cross borders and platforms in days, often stripping attribution from the earliest documented creators. Existing tools either verify isolated media uploads or summarize trends editorially without structured provenance graphs, multi-country derivation trails, or side-by-side handling of conflicting origin claims.

## 2. The Solution

**First Seen** is an open, multilingual (auto-discovered from `locales/*.json` — currently `en`, `fr`, `es`, `pt`, `ja`, `ar`), AI-readable provenance archive built on a single-file TypeScript + **Relate** (`@relate/relate-wasm@1.3.0`) graph stack:

- **Honest Provenance Invariant:** States *"first documented trace, not proof of invention"*, never scrapes social platforms, and returns explicit `not_documented` / `not_documented_in_country` statuses instead of guessing.
- **Reader-first story, expert analysis:** The public dossier explains what happened in chronological order. A separate non-indexed Analysis Workspace contains the Relate graph, map, competing claims, links, and read-only Cypher rather than forcing technical concepts onto every reader.
- **"Two Versions Exist" Comparator:** In the Analysis Workspace, it displays the earliest documented trace side by side with competing claims, dates, and contradicting public sources (with `Schema.org` `ClaimReview` JSON-LD).
- **Zero-Hardcoding Config Core:** Platforms, canonical URL rules, `embed_template`, and taxonomy live in `data/config.yaml`; active languages are auto-discovered from `locales/*.json`; countries resolve dynamically from ISO 3166-1 alpha-2 via `Intl.DisplayNames` and `world-atlas` TopoJSON; Zod schemas (`src/schema/`) act as the single source of truth for validation (`V01`–`V18`), TypeScript types, and JSON Schema export.
- **Global Connected Graph (`/<lang>/graph/`):** Interactive SVG provenance network powered by `@relate/relate-wasm` connecting trends, shared motifs, cross-platform creators, countries, platforms, and competing claims, complete with a node provenance inspector and live read-only openCypher console.
- **Synchronized Visualizations & Privacy-Facade Media:** The Analysis Workspace provides the interactive DAG derivation graph and `d3-geo` Natural Earth TopoJSON diffusion map; the public chronological story keeps click-to-load `youtube-nocookie.com` embeds and Wayback archive links.
- **5-Layer AI & Agent Readability:** Pre-rendered static HTML per locale, `ClaimReview` + `WebPage` JSON-LD, `/data/*.json` + `/data/rules.json` + `/data/cypher-seed.json` + `/llms.txt` + `sitemap.xml`, a `stdio` **MCP server** with archive status/schema, bounded read-only Relate Cypher, cross-checks, signals, and atomic proposals, plus browser **WebMCP** (`find_origin`, `path_between`, `related_trends`).

## 3. Effective Use of Relate

Relate sits at the core of static exports, server APIs, MCP/WebMCP tools, and browser visualizations:

- **Graph Model (`src/graph/builder.ts`):** Builds `Trend`, `Content`, `Creator` (merged across trends on `ref`), `Account`, `Platform`, `Country`, `Claim`, and `Motif` nodes connected by typed `DERIVES_FROM`, `PART_OF`, `POSTED_ON`, `POSTED_BY`, `BELONGS_TO`, `DOCUMENTED_IN`, `USES_MOTIF`, `ABOUT`, `MADE_BY`, and `CONTRADICTED_BY` edges, emitting deterministic `graph/firstseen.cypher` alongside native `graph/firstseen.rl` builds.
- **8 openCypher Rules (`rules/*.cypher`):**
  1. `first_seen.cypher` — earliest documented appearance ordered deterministically.
  2. `path_to_country.cypher` — variable-length `DERIVES_FROM*0..10` provenance path to any target country.
  3. `lineage_confidence.cypher` — weakest-link certainty rank along the chain + proof availability ratio.
  4. `conflicting_claims.cypher` — explicit `CONTRADICTED_BY` links plus structural conflict detection.
  5. `platform_bridges.cypher` — cross-border and cross-platform transitions.
  6. `related_trends.cypher` — cross-trend discovery through shared motifs, creators, or accounts.
  7. `cross_trend_hubs.cypher` — recurring creators, motifs, platforms, and countries that bridge trends.
  8. `recurring_creators.cypher` — creators and linked accounts recurring across the archive.
- **100% Parity Guarantee (`tests/parity.test.ts`):** Every Cypher rule is tested against a pure TypeScript reference implementation (`src/core/reference.ts`) to prove identical outputs.
- **Shared Browser Relate WASM Engine (`src/web/utils/relateRuntime.ts`):** A single in-browser `@relate/relate-wasm` instance powers the **Global Connected Graph**, the Analysis Workspace’s Relate openCypher inspector, and **WebMCP** agent queries. The WebMCP module loads only for compatible agent browsers.

## 4. Setup & Verification Commands

```bash
npm install
npm run check:data        # Validates curated trends against V01-V18 invariants
npm run check:links       # Verifies live HTTP availability of documented URLs
npm test                  # Runs schema, URL normalization, locales, parity, answer, and refactor tests
npm run build             # Builds Vite client + Relate exports + static/AI artifacts into site/
npm start                 # Serves archive and /api/* routes on http://localhost:3000
npm run mcp               # Launches stdio MCP server
```

## 5. AI Assistance Declaration

AI coding assistance was used during development for scaffolding TypeScript modules, React components, CSS styling, test suites, and documentation refactoring. All factual claims in curated trend YAML files (`data/trends/*.yaml`) are strictly sourced from cited public journalism and archives, verified against live HTTP checks (`npm run check:links`), and never generated without source verification.

## 6. Two-Minute Demo Script

1. **Home Explorer (`/en/`):** Paste a `youtu.be` or full TikTok/YouTube link or search `"Renegade"` / `"Jawsh 685"` — instant client-side canonical match with zero server leakage; filter dynamically by kind, platform, country, certainty, or conflicts; test an unknown query to show the honest *"not documented yet"* message.
2. **Global Relate Graph (`/en/graph/`):** Open **Graph** from the top bar to explore how trends, shared motifs, creators, countries, platforms, and claims connect across the whole archive; filter by node kind, inspect connected neighbors, and run openCypher queries live.
3. **Story then Analysis (`/en/trend/renegade-dance/`):** Begin with the short chronological public story. Open **Analysis** (`/en/trend/renegade-dance/analysis/`) to switch between the **Timeline**, **Propagation Graph**, and **Diffusion Map** (TopoJSON Natural Earth projection); click a country button to highlight the lineage path and sync the **Relate openCypher Inspector**; examine **Two Versions Exist** side-by-side sources.
4. **Multilingual & V2 Contributor Flow (`/fr/contribute/`):** Defaults to English (`en`) with a top-bar language selector across all 6 auto-discovered languages (including RTL Arabic support); open the V2 Contribution Builder to compose creators (`ref`, `identity_source`), multi-step derivation DAGs, media metadata, and competing claims with localized `V01`–`V18` validation.
5. **AI & MCP Endpoints:** Show `/llms.txt`, `/data/index.json`, `/data/rules.json`, then run `npm run mcp`: start with `archive_status` and `get_graph_schema`, execute a bounded `query_graph`, then show `find_origin` and an atomic `propose_record` entering moderation instead of writing the archive directly.
