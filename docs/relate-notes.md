# Relate notes (filled by the agent, every line verified by a command)

## 1. Docs
- Docs URL: https://relatedb.ai/docs/get-started/install/
- Date checked: 2026-11-25

## 2. Python install
- Package name: relate-db
- Install command: pip install relate-db
- Version installed (command and output): `pip show relate-db` -> `Version: 1.3.0` (Name: relate-db)

## 3. Graph file
- GRAPH_SUFFIX (file extension of the single file, with the dot, or "none"): .rl
- Python code to create or open a graph: `conn = relate.connect(str(path))` (after `import relate`)
- Python code to close it: `conn.close()`

## 4. Write and read
- Python code to create a node with properties: `conn.execute("CREATE (:Content {id: $id, published: $published})", {"id": "c1", "published": "2024-03-02"})`
- Python code to create a relationship with a property: `conn.execute("MATCH (a:Content {id: $src}), (b:Content {id: $dst}) CREATE (a)-[:DERIVES_FROM {type: $type}]->(b)", {"src": "c2", "dst": "c1", "type": "remix"})`
- Python code to run a Cypher query with parameters and get rows as dicts: `conn.execute(cypher, params or {}).data()`
- Output of a test query: `{'id': 'c1'}` / `{'id': 'c2'}` / `{'id': 'c3'}`

## 5. Cypher features (PASS or FAIL, with query and output)
PASS - parameters ($x): `MATCH (c:Content {id: $id}) RETURN c.published AS published` (`id="c2"`) -> `[{'published': '2024-03-09'}]`
PASS - ORDER BY with LIMIT: `MATCH (c:Content) RETURN c.id AS id ORDER BY c.published DESC LIMIT 1` -> `[{'id': 'c3'}]`
PASS - OPTIONAL MATCH: `MATCH (c:Content {id: 'c1'}) OPTIONAL MATCH (c)-[:DERIVES_FROM]->(p:Content) RETURN c.id AS id, p.id AS parent` -> `[{'id': 'c1', 'parent': None}]`
PASS - collect(): `MATCH (c:Content) RETURN collect(c.id) AS ids` -> `[{'ids': ['c1', 'c2', 'c3']}]`
PASS - variable-length path [:R*0..10]: Q5 -> `[{'chain': ['c3', 'c2', 'c1'], 'n': 2}]`; Q6 `MATCH p = (a:Content)-[:DERIVES_FROM*1..10]->(b:Content) RETURN count(p) AS n` -> `[{'n': 3}]`
PASS - nodes(p) with list comprehension: `MATCH p = (leaf:Content {id: 'c3'})-[:DERIVES_FROM*0..10]->(root:Content) RETURN [x IN nodes(p) | x.id] AS chain, length(p) AS n ORDER BY n DESC LIMIT 1` -> `chain=['c3', 'c2', 'c1']`
PASS - length(p): `MATCH p = (leaf:Content {id: 'c3'})-[:DERIVES_FROM*0..10]->(root:Content) RETURN [x IN nodes(p) | x.id] AS chain, length(p) AS n ORDER BY n DESC LIMIT 1` -> `n=2`

## 6. WebAssembly in the browser
- Result (WORKS, DOES NOT WORK, UNKNOWN): WORKS
- Evidence: `@relate/relate-wasm@1.3.0` (`relate.js` + `relate_bg.wasm`) loaded via ES module in `scratch/wasm-test.html` on `http://localhost:8000/wasm-test.html`; created 2 nodes in an in-memory `RelateDb` and `MATCH (n) RETURN count(n) AS n` displayed `2` in `#out` (verified by user browser screenshot).

## 7. Relate MCP server
- Command: `relate serve --database PATH --mcp stdio [--read-only]` (or `--mcp PORT` for streamable HTTP; NOT RUN — documented at `https://relatedb.ai/docs/reference/server/mcp/`)
- Tools listed: `get_schema`, `read_cypher`, `write_cypher` (`write_cypher` is omitted when opened `--read-only`; NOT RUN)

## 8. Decision
- FALLBACK_RULES (rules computed in Python instead of Cypher, or "none"): none
- BROWSER_GRAPH (yes or no): yes
