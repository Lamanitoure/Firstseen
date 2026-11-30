MATCH (cr:Creator)<-[:BELONGS_TO]-(:Account)<-[:POSTED_BY]-(c:Content)-[:PART_OF]->(t:Trend)
WITH cr, collect(DISTINCT t.id) AS trend_ids, count(DISTINCT t) AS trend_count, count(DISTINCT c) AS clip_count
WHERE trend_count > 1
RETURN
  "creator" AS entity_kind,
  cr.uid AS entity_id,
  cr.display AS label,
  cr.global_ref AS global_ref,
  trend_ids,
  trend_count,
  clip_count
UNION
MATCH (m:Motif)<-[:USES_MOTIF]-(t:Trend)
WITH m, collect(DISTINCT t.id) AS trend_ids, count(DISTINCT t) AS trend_count
WHERE trend_count > 1
RETURN
  "motif" AS entity_kind,
  m.id AS entity_id,
  m.id AS label,
  "" AS global_ref,
  trend_ids,
  trend_count,
  trend_count AS clip_count
UNION
MATCH (p:Platform)<-[:POSTED_ON]-(c:Content)-[:PART_OF]->(t:Trend)
WITH p, collect(DISTINCT t.id) AS trend_ids, count(DISTINCT t) AS trend_count, count(DISTINCT c) AS clip_count
WHERE trend_count > 1
RETURN
  "platform" AS entity_kind,
  p.id AS entity_id,
  p.name AS label,
  "" AS global_ref,
  trend_ids,
  trend_count,
  clip_count
UNION
MATCH (co:Country)<-[:DOCUMENTED_IN]-(c:Content)-[:PART_OF]->(t:Trend)
WITH co, collect(DISTINCT t.id) AS trend_ids, count(DISTINCT t) AS trend_count, count(DISTINCT c) AS clip_count
WHERE trend_count > 1
RETURN
  "country" AS entity_kind,
  co.code AS entity_id,
  co.code AS label,
  "" AS global_ref,
  trend_ids,
  trend_count,
  clip_count
