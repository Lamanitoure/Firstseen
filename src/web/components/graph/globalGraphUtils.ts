import type {
  GlobalGraphEdge,
  GlobalGraphNode,
  GlobalGraphSnapshot,
  GlobalNodeKind,
} from "../../utils/relateRuntime";

export const NODE_KIND_ORDER: GlobalNodeKind[] = [
  "Trend",
  "Motif",
  "Creator",
  "Platform",
  "Country",
  "Claim",
];

export function buildNodeCypherQuery(node: GlobalGraphNode): string {
  switch (node.kind) {
    case "Trend":
      return [
        `MATCH (t:Trend {id: ${JSON.stringify(node.entityId)}})<-[:PART_OF]-(c:Content)`,
        `OPTIONAL MATCH (c)-[:POSTED_ON]->(p:Platform)`,
        `OPTIONAL MATCH (c)-[:DOCUMENTED_IN]->(co:Country)`,
        `RETURN c.id AS step, c.published AS published, p.name AS platform, co.code AS country, c.certainty AS certainty`,
        `ORDER BY c.published ASC, c.id ASC`,
      ].join("\n");
    case "Motif":
      return [
        `MATCH (t:Trend)-[:USES_MOTIF]->(m:Motif {id: ${JSON.stringify(node.entityId)}})`,
        `RETURN t.id AS trend_id, t.name_original AS trend, m.id AS motif`,
        `ORDER BY t.id ASC`,
      ].join("\n");
    case "Creator":
      return [
        `MATCH (cr:Creator {uid: ${JSON.stringify(node.entityId)}})<-[:BELONGS_TO]-(a:Account)<-[:POSTED_BY]-(c:Content)-[:PART_OF]->(t:Trend)`,
        `RETURN DISTINCT t.id AS trend_id, t.name_original AS trend, a.uid AS account, c.published AS published`,
        `ORDER BY c.published ASC`,
      ].join("\n");
    case "Country":
      return [
        `MATCH (co:Country {code: ${JSON.stringify(node.entityId)}})<-[:DOCUMENTED_IN]-(c:Content)-[:PART_OF]->(t:Trend)`,
        `RETURN t.id AS trend_id, t.name_original AS trend, c.id AS step, c.published AS published, c.certainty AS certainty`,
        `ORDER BY c.published ASC`,
      ].join("\n");
    case "Platform":
      return [
        `MATCH (p:Platform {id: ${JSON.stringify(node.entityId)}})<-[:POSTED_ON]-(c:Content)-[:PART_OF]->(t:Trend)`,
        `RETURN t.id AS trend_id, t.name_original AS trend, count(c) AS clips, min(c.published) AS earliest`,
        `ORDER BY earliest ASC`,
      ].join("\n");
    case "Claim":
      return [
        `MATCH (k:Claim {uid: ${JSON.stringify(node.entityId)}})-[:ABOUT]->(t:Trend)`,
        `OPTIONAL MATCH (k)-[:MADE_BY]->(cr:Creator)`,
        `OPTIONAL MATCH (k)-[:CONTRADICTED_BY]->(c:Content)`,
        `RETURN t.id AS trend_id, k.id AS claim_id, cr.display AS claimant, k.certainty AS certainty, collect(c.id) AS contradicted_by`,
      ].join("\n");
  }
}

export function excludeFixtureGraphNodes(
  snapshot: GlobalGraphSnapshot,
  fixtureTrendIds: Set<string>
): GlobalGraphSnapshot {
  if (fixtureTrendIds.size === 0) return snapshot;

  const keptNodes = snapshot.nodes.filter((node) => {
    if (node.kind === "Trend") {
      return !fixtureTrendIds.has(node.entityId);
    }
    const publicTrendRefs = node.trendIds.filter((id) => !fixtureTrendIds.has(id));
    return publicTrendRefs.length > 0;
  });
  const keptKeys = new Set(keptNodes.map((n) => n.key));

  return {
    nodes: keptNodes,
    edges: snapshot.edges.filter(
      (e) => keptKeys.has(e.from) && keptKeys.has(e.to)
    ),
  };
}

export function filterGlobalGraph(
  snapshot: GlobalGraphSnapshot | null,
  kindFilter: "all" | GlobalNodeKind
): GlobalGraphSnapshot {
  if (!snapshot) return { nodes: [], edges: [] };
  if (kindFilter === "all") return snapshot;

  const matchingKeys = new Set(
    snapshot.nodes.filter((n) => n.kind === kindFilter).map((n) => n.key)
  );
  const connectedKeys = new Set(matchingKeys);
  for (const edge of snapshot.edges) {
    if (matchingKeys.has(edge.from) || matchingKeys.has(edge.to)) {
      connectedKeys.add(edge.from);
      connectedKeys.add(edge.to);
    }
  }

  return {
    nodes: snapshot.nodes.filter((n) => connectedKeys.has(n.key)),
    edges: snapshot.edges.filter(
      (e) => connectedKeys.has(e.from) && connectedKeys.has(e.to)
    ),
  };
}

/** Keeps one entity and its immediate evidence relationships for focused reading. */
export function focusGlobalGraph(
  snapshot: GlobalGraphSnapshot,
  focusNodeKey: string | null
): GlobalGraphSnapshot {
  if (!focusNodeKey || !snapshot.nodes.some((node) => node.key === focusNodeKey)) {
    return snapshot;
  }

  const includedKeys = collectNeighborKeys(snapshot.edges, focusNodeKey);
  includedKeys.add(focusNodeKey);
  return {
    nodes: snapshot.nodes.filter((node) => includedKeys.has(node.key)),
    edges: snapshot.edges.filter(
      (edge) => includedKeys.has(edge.from) && includedKeys.has(edge.to)
    ),
  };
}

export function computeGlobalGraphLayout(nodes: GlobalGraphNode[]): {
  width: number;
  height: number;
  positions: Map<string, { x: number; y: number }>;
} {
  const leftNodes = nodes.filter(
    (n) => n.kind === "Motif" || n.kind === "Creator"
  );
  const centerNodes = nodes.filter(
    (n) => n.kind === "Trend" || n.kind === "Claim"
  );
  const rightNodes = nodes.filter(
    (n) => n.kind === "Platform" || n.kind === "Country"
  );

  const maxRows = Math.max(
    leftNodes.length,
    centerNodes.length,
    rightNodes.length,
    4
  );
  const width = 940;
  const height = Math.max(440, 64 + maxRows * 38);

  const distributeY = (items: GlobalGraphNode[], x: number) => {
    const map = new Map<string, { x: number; y: number }>();
    const usableHeight = height - 72;
    items.forEach((node, idx) => {
      const y =
        items.length === 1
          ? height / 2
          : 36 + (idx * usableHeight) / Math.max(items.length - 1, 1);
      map.set(node.key, { x, y });
    });
    return map;
  };

  const positions = new Map<string, { x: number; y: number }>();
  for (const [k, v] of distributeY(leftNodes, 210)) positions.set(k, v);
  for (const [k, v] of distributeY(centerNodes, 470)) positions.set(k, v);
  for (const [k, v] of distributeY(rightNodes, 730)) positions.set(k, v);

  return { width, height, positions };
}

export function collectNeighborKeys(
  edges: GlobalGraphEdge[],
  selectedNodeKey: string | null
): Set<string> {
  const set = new Set<string>();
  if (!selectedNodeKey) return set;
  for (const edge of edges) {
    if (edge.from === selectedNodeKey) set.add(edge.to);
    if (edge.to === selectedNodeKey) set.add(edge.from);
  }
  return set;
}
