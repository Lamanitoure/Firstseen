MATCH (child:Content)-[:PART_OF]->(:Trend {id: $trend})
MATCH (child)-[r:DERIVES_FROM]->(parent:Content)
MATCH (child)-[:POSTED_ON]->(to_plat:Platform)
MATCH (parent)-[:POSTED_ON]->(from_plat:Platform)
OPTIONAL MATCH (child)-[:DOCUMENTED_IN]->(to_co:Country)
OPTIONAL MATCH (parent)-[:DOCUMENTED_IN]->(from_co:Country)
WITH parent, child, r, from_co, to_co, from_plat, to_plat
WHERE (from_co.code <> to_co.code)
   OR (from_co IS NULL AND to_co IS NOT NULL)
   OR (from_co IS NOT NULL AND to_co IS NULL)
   OR (from_plat.id <> to_plat.id)
RETURN
  parent.id AS from_id,
  child.id AS to_id,
  r.type AS derive_type,
  from_co.code AS from_country,
  to_co.code AS to_country,
  from_plat.id AS from_platform,
  to_plat.id AS to_platform,
  child.published AS published
ORDER BY published ASC, from_id ASC, to_id ASC
