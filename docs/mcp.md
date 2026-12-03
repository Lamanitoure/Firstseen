# First Seen MCP Server & WebMCP

First Seen exposes a full moderation-safe archive interface both over local `stdio` MCP (`src/mcp/server.ts`) and remotely over stateless Streamable HTTP at `POST /mcp` (`src/mcp/httpTransport.ts`). Browser WebMCP (`navigator.modelContext` in `src/web/webmcp.ts`) deliberately exposes only the three public provenance lookup tools; it never exposes moderation or submission capabilities from a visitor’s browser.

## Running the Local MCP Server (`stdio`)

```bash
npm run mcp
```

Include demo fixture trends when testing without curated trend YAML files (`FIRSTSEEN_FIXTURES=1 npm run mcp`; defaults to curated non-fixture trends when unset).

## Remote Streamable HTTP MCP (`POST /mcp`)

The Express server (`npm run dev` or `npm start`) mounts a stateless Streamable HTTP MCP endpoint at `/mcp` (rate-limited to 60 requests/minute per IP).

Example JSON-RPC call using `curl`:

```bash
curl -sS -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "find_origin",
      "arguments": { "query": "renegade-dance" }
    }
  }'
```

You can also inspect tools via `"method": "tools/list"` or run bounded openCypher queries via `"name": "query_graph"`. `GET /mcp` and `DELETE /mcp` return `405` because the HTTP transport is stateless.

## MCP Tools (`stdio` & `POST /mcp`)

1. `find_origin({ query, lang? })`
   - Looks up by trend ID, localized name, alias, creator, or canonical social URL.
   - Returns `status: "documented"` or `"not_documented"`, earliest clip metadata, `sources`, `certainty`, `conflicting_claims`, `last_verified`, `license`, `permalink`, and `interpretation`.
2. `path_between({ query, country, lang? })`
   - Traces chronological propagation to an ISO 3166-1 alpha-2 `country`.
   - Returns `chain[]`, `lineage_confidence` (weakest certainty rank + available/archived proof ratio), or `status: "not_documented_in_country"`.
3. `related_trends({ trend, lang? })`
   - Returns trends linked via shared `Motif`, `Creator` (`ref`), or `Account` inside the Relate graph.
4. `archive_status()` and `get_graph_schema()`
   - Describe the active archive, supported locales, record counts, Relate projection labels, properties, and relationships before an agent queries it.
5. `query_graph({ query })`
   - Runs one actual Relate Cypher query against the active graph.
   - Only a single `MATCH` / `OPTIONAL MATCH` query ending in `LIMIT 1..100` is accepted; mutation clauses and procedures are rejected.
6. `graph_hubs({ lang? })`, `get_trend({ query, lang? })`, and `search_trends({...})`
   - Browse graph bridges, retrieve a full documented record, or filter the archive by text, kind, motif, country, or platform.
7. `check_url({ url })` and `cross_check_candidate({...})`
   - Check public evidence reachability with SSRF protection and compare a draft’s URLs, creators, motifs, and dates with the active archive.
8. `submit_signal({...})` and `propose_record({ mode, proposal, ... })`
   - Create moderation queue entries only. `propose_record` accepts an atomic `{ targetTrendId, operations }` command, never a complete record snapshot, and never writes directly to the published archive.

## Browser WebMCP tools

Browser WebMCP exposes `find_origin`, `path_between`, and `related_trends` against the in-browser Relate WASM projection. This intentionally smaller, read-only surface keeps visitor-side agents from submitting or moderating archive data. Its module is loaded only when the browser advertises `navigator.modelContext`; ordinary public readers do not download the agent integration.
