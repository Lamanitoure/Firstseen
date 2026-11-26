MATCH (first:Content)-[:PART_OF]->(t:Trend {id: $trend})
WITH t, first
ORDER BY first.published ASC, first.id ASC
LIMIT 1
MATCH (k:Claim)-[:ABOUT]->(t)
MATCH (k)-[mb:MADE_BY]->(cr:Creator)
OPTIONAL MATCH (k)-[:CONTRADICTED_BY]->(contra:Content)
OPTIONAL MATCH (cr)<-[:BELONGS_TO]-(:Account)<-[:POSTED_BY]-(early:Content)-[:PART_OF]->(t)
WHERE early.published <= first.published
WITH k, mb, collect(DISTINCT contra.id) AS contradicted_by, count(DISTINCT early) AS early_count
WHERE size(contradicted_by) > 0 OR early_count = 0
RETURN
  k.id AS id,
  mb.local_id AS by,
  k.certainty AS certainty,
  contradicted_by AS contradicted_by,
  (early_count = 0) AS structural_conflict
ORDER BY id ASC
