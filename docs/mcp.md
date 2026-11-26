# First Seen MCP Server & WebMCP

First Seen exposes identical provenance tools over local `stdio` MCP (`src/mcp/server.ts`) and browser WebMCP (`navigator.modelContext` in `src/web/webmcp.ts`).

## Running the Local MCP Server

```bash
npm run mcp
```

Include demo fixture trends when testing without curated trend YAML files (`FIRSTSEEN_FIXTURES=1 npm run mcp`; defaults to curated non-fixture trends when unset).

## Exposed Tools

1. `find_origin({ query, lang? })`
   - Looks up by trend ID, localized name, alias, creator, or canonical social URL.
   - Returns `status: "documented"` or `"not_documented"`, earliest clip metadata, `sources`, `certainty`, `conflicting_claims`, `last_verified`, `license`, `permalink`, and `interpretation`.
2. `path_between({ query, country, lang? })`
   - Traces chronological propagation to an ISO 3166-1 alpha-2 `country`.
   - Returns `chain[]`, `lineage_confidence` (weakest certainty rank + available/archived proof ratio), or `status: "not_documented_in_country"`.
3. `related_trends({ trend, lang? })`
   - Returns trends linked via shared `Motif`, `Creator` (`ref`), or `Account` inside the Relate graph.
