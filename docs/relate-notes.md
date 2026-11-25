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
- parameters ($x):
- ORDER BY with LIMIT:
- OPTIONAL MATCH:
- collect():
- variable-length path [:R*0..10]:
- nodes(p) with list comprehension:
- length(p):

## 6. WebAssembly in the browser
- Result (WORKS, DOES NOT WORK, UNKNOWN):
- Evidence:

## 7. Relate MCP server
- Command:
- Tools listed:

## 8. Decision
- FALLBACK_RULES (rules computed in Python instead of Cypher, or "none"):
- BROWSER_GRAPH (yes or no):
