MATCH (k:Claim)-[:ABOUT]->(:Trend {id: $trend})
MATCH (k)-[:CONTRADICTED_BY]->(c:Content)
RETURN k.id AS id, k.certainty AS certainty, collect(c.id) AS contradicted_by
ORDER BY id ASC
