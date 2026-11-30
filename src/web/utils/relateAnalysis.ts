import {
  findRuleById,
  getRelateRuntime,
  runReadOnlyCypher,
  type GlobalGraphEdge,
} from "./relateRuntime";
import {
  buildEntityPathCypher,
  extractEntityPathFromRows,
  type CrossTrendHubResult,
  type EntityPathResult,
} from "./relateAnalysisPure";

export type { CrossTrendHubResult, EntityPathResult };
export {
  buildEntityPathCypher,
  extractEntityPathFromRows,
  filterHubsByKind,
  parseGlobalNodeKey,
} from "./relateAnalysisPure";

export async function queryCrossTrendHubsInRelate(): Promise<{
  hubs: CrossTrendHubResult[];
  cypher: string;
}> {
  const { manifest } = await getRelateRuntime();
  const rule = findRuleById(manifest, "cross_trend_hubs");
  if (!rule) {
    throw new Error("Missing cross_trend_hubs rule in manifest");
  }

  const res = await runReadOnlyCypher<{
    entity_kind: CrossTrendHubResult["entity_kind"];
    entity_id: string;
    label: string;
    global_ref: string;
    trend_ids: string[];
    trend_count: number;
    clip_count: number;
  }>(rule.cypher);

  const hubs: CrossTrendHubResult[] = res.rows
    .map((row) => ({
      entity_kind: row.entity_kind,
      entity_id: String(row.entity_id),
      label: String(row.label),
      global_ref: String(row.global_ref ?? ""),
      trend_ids: Array.isArray(row.trend_ids)
        ? row.trend_ids.map(String).sort()
        : [],
      trend_count: Number(row.trend_count),
      clip_count: Number(row.clip_count),
    }))
    .sort((a, b) => {
      if (b.trend_count !== a.trend_count) return b.trend_count - a.trend_count;
      if (b.clip_count !== a.clip_count) return b.clip_count - a.clip_count;
      if (a.entity_kind !== b.entity_kind) {
        return a.entity_kind.localeCompare(b.entity_kind);
      }
      return a.entity_id.localeCompare(b.entity_id);
    });

  return { hubs, cypher: rule.cypher };
}

export async function findEntityPathInRelate(
  sourceKey: string,
  targetKey: string,
  edges: GlobalGraphEdge[]
): Promise<EntityPathResult | null> {
  if (!sourceKey || !targetKey || sourceKey === targetKey) {
    return null;
  }

  const semanticCypher = buildEntityPathCypher(sourceKey, targetKey, {
    includePlatforms: false,
    maxHops: 8,
  });
  if (!semanticCypher) return null;

  const semanticRes = await runReadOnlyCypher<{
    path_nodes: string[];
    hops: number;
  }>(semanticCypher);
  const semanticParsed = extractEntityPathFromRows(
    semanticRes.rows,
    edges,
    semanticCypher,
    false
  );
  if (semanticParsed.found) {
    return semanticParsed;
  }

  const fallbackCypher = buildEntityPathCypher(sourceKey, targetKey, {
    includePlatforms: true,
    maxHops: 5,
  });
  if (!fallbackCypher) return semanticParsed;

  const fallbackRes = await runReadOnlyCypher<{
    path_nodes: string[];
    hops: number;
  }>(fallbackCypher);
  return extractEntityPathFromRows(
    fallbackRes.rows,
    edges,
    fallbackCypher,
    true
  );
}
