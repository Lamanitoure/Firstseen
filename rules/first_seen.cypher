MATCH (c:Content)-[:PART_OF]->(t:Trend {id: $trend})
RETURN c.id AS id, c.published AS published
ORDER BY c.published ASC, c.id ASC
LIMIT 1
