# First Seen — Hackathon Submission

**Contest:** Relate by Neo4j Hackathon (Devpost)  
**Project Name:** First Seen  
**Tagline:** Open, source-verified provenance archive tracing where cultural trends first appeared and how they travelled across borders and platforms — backed by Relate.

---

## 1. The Problem

Online dances, sounds, challenges, and memes cross borders and platforms in days, often stripping attribution from the earliest documented creators. Existing tools either verify isolated media uploads or summarize trends editorially without structured provenance graphs, multi-country derivation trails, or side-by-side handling of conflicting origin claims.

## 2. The Solution

**First Seen** is an open, bilingual (`en` / `fr`, auto-discovered from `locales/*.json`), AI-readable provenance archive built on a single-file TypeScript + **Relate** (`@relate/relate-wasm@1.3.0`) graph stack:

- **Honest Provenance Invariant:** States *"first documented trace, not proof of invention"*, never scrapes social platforms, and returns explicit `not_documented` / `not_documented_in_country` statuses instead of guessing.
- **"Two Versions Exist" Comparator:** Rather than adjudicating authorship disputes, displays the earliest documented trace side by side with competing claims, dates, and contradicting public sources (with `Schema.org` `ClaimReview` JSON-LD).
- **Zero-Hardcoding Config Core:** Platforms, canonical URL rules, and taxonomy live in `data/config.yaml`; active languages are auto-discovered from `locales/*.json`; countries resolve dynamically from ISO 3166-1 alpha-2 via `Intl.DisplayNames`; Zod schemas (`src/schema/`) act as the single source of truth for validation (`V01`–`V18`), TypeScript types, and JSON Schema export.
- **Synchronized Visualizations & Privacy-Facade Media:** Editorial timeline ↔ interactive DAG derivation graph ↔ SVG geographic diffusion map, with click-to-load `youtube-nocookie.com` embeds and Wayback archive links.
- **5-Layer AI & Agent Readability:** Pre-rendered static HTML per locale, `ClaimReview` + `WebPage` JSON-LD, `/data/*.json` + `/llms.txt` + `sitemap.xml`, a `stdio` **MCP server** (`find_origin`, `path_between`, `related_trends`), and browser **WebMCP** (`navigator.modelContext`).

## 3. Effective Use of Relate

Relate sits at the core of both the server/MCP query engine and the browser:

- **Graph Model (`src/graph/builder.ts`):** Builds `Trend`, `Content`, `Creator` (merged across trends on `ref`), `Account`, `Platform`, `Country`, `Claim`, and `Motif` nodes connected by typed `DERIVES_FROM`, `PART_OF`, `POSTED_ON`, `POSTED_BY`, `BELONGS_TO`, `DOCUMENTED_IN`, `USES_MOTIF`, `ABOUT`, `MADE_BY`, and `CONTRADICTED_BY` edges.
- **6 openCypher Rules (`rules/*.cypher`):**
  1. `first_seen.cypher` — earliest documented appearance ordered deterministically.
  2. `path_to_country.cypher` — variable-length `DERIVES_FROM*0..10` provenance path to any target country.
  3. `lineage_confidence.cypher` — weakest-link certainty rank along the chain + proof availability ratio.
  4. `conflicting_claims.cypher` — explicit `CONTRADICTED_BY` links plus structural conflict detection.
  5. `platform_bridges.cypher` — cross-border and cross-platform transitions.
  6. `related_trends.cypher` — cross-trend discovery through shared motifs, creators, or accounts.
- **100% Parity Guarantee (`tests/parity.test.ts`):** Every Cypher rule is tested against a pure TypeScript reference implementation (`src/core/reference.ts`) to prove identical outputs.
- **In-Browser Cypher Explorer (`@relate/relate-wasm`):** Researchers and judges can open the *"Under the hood: Cypher Explorer"* drawer on any story page to run live read-only openCypher queries directly inside the browser.

## 4. Setup & Verification Commands

```bash
npm install
npm run check:data        # Validates curated trends against V01-V18 invariants
npm run check:links       # Verifies live HTTP availability of documented URLs
npm test                  # Runs schema, URL normalization, locales, parity, and answer contract tests
npm run build             # Builds Vite client + static/AI artifacts into site/
npm start                 # Serves archive and /api/* routes on http://localhost:3000
npm run mcp               # Launches stdio MCP server
```

## 5. AI Assistance Declaration

AI coding assistance was used during development for scaffolding TypeScript modules, React components, CSS styling, test suites, and documentation refactoring. All factual claims in curated trend YAML files (`data/trends/*.yaml`) are strictly sourced from cited public journalism and archives, verified against live HTTP checks (`npm run check:links`), and never generated without source verification.

## 6. Two-Minute Demo Script

1. **Home Explorer (`/en/`):** Paste a `youtu.be` or full TikTok/YouTube link or search `"Renegade"` / `"Jawsh 685"` — instant client-side canonical match with zero server leakage; filter dynamically by kind, platform, country, certainty, or conflicts; test an unknown query to show the honest *"not documented yet"* message.
2. **Story Page (`/en/trend/renegade-dance/` & `/en/trend/jerusalema-dance-challenge/`):** Switch between **Timeline**, **Propagation Graph**, and **Diffusion Map**; highlight a country path to inspect weakest-link **Lineage Strength**; examine **Two Versions Exist** side-by-side sources; download a PNG share card.
3. **Relate Under the Hood:** Open **"Under the hood: Cypher Explorer"** on the story page and run the preset `openCypher` queries live in WebAssembly (`@relate/relate-wasm`).
4. **Bilingual & Contributor Flow (`/fr/contribute/`):** Switch language via `en / fr` in the top bar; open the Contribution Builder to watch dynamic per-locale fields (`anglais` / `français`) validate `V01`–`V18` rules live into exportable YAML.
5. **AI & MCP Endpoints:** Show `/llms.txt`, `/data/index.json`, and run `npm run mcp` (`find_origin` / `path_between` / `related_trends`).
