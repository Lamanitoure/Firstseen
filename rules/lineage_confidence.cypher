MATCH (leaf:Content)-[:PART_OF]->(:Trend {id: $trend})
MATCH (leaf)-[:DOCUMENTED_IN]->(:Country {code: $country})
WITH leaf
ORDER BY leaf.published ASC, leaf.id ASC
LIMIT 1
MATCH p = (leaf)-[:DERIVES_FROM*0..10]->(root:Content)
RETURN
  [x IN nodes(p) | x.id] AS chain,
  [x IN nodes(p) | x.certainty_rank] AS ranks,
  [x IN nodes(p) | x.availability] AS availabilities,
  [x IN nodes(p) | x.archive_url] AS archive_urls,
  length(p) AS n
ORDER BY n DESC
LIMIT 1
