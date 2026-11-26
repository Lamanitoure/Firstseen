MATCH (t:Trend {id: $trend})-[:USES_MOTIF]->(m:Motif)<-[:USES_MOTIF]-(other:Trend)
WHERE other.id <> t.id
RETURN other.id AS trend_id, "motif" AS kind, m.id AS value
UNION
MATCH (t:Trend {id: $trend})<-[:PART_OF]-(:Content)-[:POSTED_BY]->(:Account)-[:BELONGS_TO]->(cr:Creator)
WHERE cr.global_ref <> ""
MATCH (other:Trend)<-[:PART_OF]-(:Content)-[:POSTED_BY]->(:Account)-[:BELONGS_TO]->(cr)
WHERE other.id <> t.id
RETURN DISTINCT other.id AS trend_id, "creator" AS kind, cr.global_ref AS value
UNION
MATCH (t:Trend {id: $trend})<-[:PART_OF]-(:Content)-[:POSTED_BY]->(acc:Account)<-[:POSTED_BY]-(:Content)-[:PART_OF]->(other:Trend)
WHERE other.id <> t.id
RETURN DISTINCT other.id AS trend_id, "account" AS kind, acc.uid AS value
