# For AI Agents & Crawlers

First Seen provides five machine-readable layers designed for zero-hallucination provenance retrieval:

1. **Discovery index:** `/llms.txt` summarizes endpoints and documented trends.
2. **Archive catalog, Cypher seed & rules:** `/data/index.json` lists all trends (`names`, `aliases`, `first_country`, `countries_count`, `has_conflict`) plus `urls` mapping canonical URLs to `trend_id`; `/data/rules.json` and `/data/cypher-seed.json` expose canonical `rules/*.cypher` definitions and deterministic Relate seed payloads.
3. **Per-trend JSON:** `/data/<trend-id>.json` provides full `first_seen`, `journey`, `conflicts`, `bridges`, `confidence_by_country`, `related`, and `meta`.
4. **Schema.org JSON-LD:** Each trend page embeds `WebPage` and `ClaimReview` structured data.
5. **MCP & WebMCP:** `npm run mcp` exposes provenance lookup, bounded read-only Relate Cypher (`archive_status`, `get_graph_schema`, `query_graph`), archive cross-checks, and moderation-only atomic proposal tools. Browser `navigator.modelContext` deliberately exposes only `find_origin`, `path_between`, and `related_trends`, with explicit `not_documented` / `not_documented_in_country` statuses.

Policy invariant: `first documented trace, not proof of invention`.
