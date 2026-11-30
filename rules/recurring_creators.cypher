MATCH (t:Trend {id: $trend})<-[:PART_OF]-(:Content)-[:POSTED_BY]->(a1:Account)-[:BELONGS_TO]->(cr:Creator)
MATCH (cr)<-[:BELONGS_TO]-(a2:Account)<-[:POSTED_BY]-(:Content)-[:PART_OF]->(other:Trend)
WHERE other.id <> t.id
RETURN
  cr.uid AS creator_uid,
  cr.display AS display,
  cr.global_ref AS global_ref,
  collect(DISTINCT a1.uid) AS trend_accounts,
  collect(DISTINCT other.id) AS other_trends
ORDER BY display ASC
