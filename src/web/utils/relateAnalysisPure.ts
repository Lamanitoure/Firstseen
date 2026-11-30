import type { CrossTrendHubResult } from "../../core/reference";
import type { GlobalGraphEdge, GlobalNodeKind } from "./relateRuntime";

export type { CrossTrendHubResult };

export interface ParsedGlobalNodeKey {
  kind: GlobalNodeKind;
  entityId: string;
}

export interface EntityPathResult {
  found: boolean;
  hops: number;
  rawNodes: string[];
  visualNodeKeys: string[];
  visualEdgeKeys: string[];
  cypher: string;
  usedPlatformFallback: boolean;
}

const VISUAL_NODE_KINDS = new Set<string>([
  "Trend",
  "Motif",
  "Creator",
  "Platform",
  "Country",
  "Claim",
]);

export function parseGlobalNodeKey(key: string): ParsedGlobalNodeKey | null {
  const sep = key.indexOf(":");
  if (sep <= 0) return null;
  const rawKind = key.slice(0, sep);
  const entityId = key.slice(sep + 1);
  if (!entityId || !VISUAL_NODE_KINDS.has(rawKind)) return null;
  return {
    kind: rawKind as GlobalNodeKind,
    entityId,
  };
}

function buildNodeMatchPattern(
  alias: string,
  parsed: ParsedGlobalNodeKey
): string {
  const val = JSON.stringify(parsed.entityId);
  switch (parsed.kind) {
    case "Trend":
      return `(${alias}:Trend {id: ${val}})`;
    case "Motif":
      return `(${alias}:Motif {id: ${val}})`;
    case "Creator":
      return `(${alias}:Creator {uid: ${val}})`;
    case "Platform":
      return `(${alias}:Platform {id: ${val}})`;
    case "Country":
      return `(${alias}:Country {code: ${val}})`;
    case "Claim":
      return `(${alias}:Claim {uid: ${val}})`;
  }
}

export function buildEntityPathCypher(
  sourceKey: string,
  targetKey: string,
  options?: { includePlatforms?: boolean; maxHops?: number }
): string | null {
  const source = parseGlobalNodeKey(sourceKey);
  const target = parseGlobalNodeKey(targetKey);
  if (!source || !target) return null;

  const includePlatforms =
    options?.includePlatforms ??
    (source.kind === "Platform" || target.kind === "Platform");
  const maxHops = options?.maxHops ?? (includePlatforms ? 5 : 8);

  const relTypes = includePlatforms
    ? "USES_MOTIF|PART_OF|POSTED_ON|DOCUMENTED_IN|POSTED_BY|BELONGS_TO|ABOUT"
    : "USES_MOTIF|PART_OF|DOCUMENTED_IN|POSTED_BY|BELONGS_TO|ABOUT";

  const left = buildNodeMatchPattern("a", source);
  const right = buildNodeMatchPattern("b", target);

  return [
    `MATCH p = ${left}-[:${relTypes}*1..${maxHops}]-${right}`,
    `RETURN [n IN nodes(p) | labels(n)[0] + ":" + coalesce(n.uid, n.id, n.code, "")] AS path_nodes, length(p) AS hops`,
    `ORDER BY hops ASC`,
    `LIMIT 1`,
  ].join("\n");
}

export function computeHighlightedEdgeKeys(
  visualNodeKeys: string[],
  edges: GlobalGraphEdge[]
): string[] {
  const matched = new Set<string>();
  for (let i = 0; i < visualNodeKeys.length - 1; i += 1) {
    const a = visualNodeKeys[i];
    const b = visualNodeKeys[i + 1];
    for (const edge of edges) {
      if (
        (edge.from === a && edge.to === b) ||
        (edge.from === b && edge.to === a)
      ) {
        matched.add(edge.key);
      }
    }
  }
  return Array.from(matched);
}

export function extractEntityPathFromRows(
  rows: Array<Record<string, unknown>>,
  edges: GlobalGraphEdge[],
  cypher: string,
  usedPlatformFallback = false
): EntityPathResult {
  const firstRow = rows[0];
  if (!firstRow || !Array.isArray(firstRow.path_nodes)) {
    return {
      found: false,
      hops: 0,
      rawNodes: [],
      visualNodeKeys: [],
      visualEdgeKeys: [],
      cypher,
      usedPlatformFallback,
    };
  }

  const rawNodes = firstRow.path_nodes.map(String);
  const visualNodeKeys: string[] = [];
  for (const raw of rawNodes) {
    const parsed = parseGlobalNodeKey(raw);
    if (parsed && visualNodeKeys[visualNodeKeys.length - 1] !== raw) {
      visualNodeKeys.push(raw);
    }
  }

  return {
    found: rawNodes.length > 0,
    hops: Number(firstRow.hops ?? Math.max(rawNodes.length - 1, 0)),
    rawNodes,
    visualNodeKeys,
    visualEdgeKeys: computeHighlightedEdgeKeys(visualNodeKeys, edges),
    cypher,
    usedPlatformFallback,
  };
}

export function filterHubsByKind(
  hubs: CrossTrendHubResult[],
  kind: "all" | CrossTrendHubResult["entity_kind"],
  excludedTrendIds?: Set<string>
): CrossTrendHubResult[] {
  return hubs
    .map((hub) => {
      if (!excludedTrendIds || excludedTrendIds.size === 0) return hub;
      const publicTrendIds = hub.trend_ids.filter(
        (id) => !excludedTrendIds.has(id)
      );
      return {
        ...hub,
        trend_ids: publicTrendIds,
        trend_count: publicTrendIds.length,
      };
    })
    .filter((hub) => hub.trend_count > 1)
    .filter((hub) => kind === "all" || hub.entity_kind === kind)
    .sort((a, b) => {
      if (b.trend_count !== a.trend_count) return b.trend_count - a.trend_count;
      if (b.clip_count !== a.clip_count) return b.clip_count - a.clip_count;
      if (a.entity_kind !== b.entity_kind) {
        return a.entity_kind.localeCompare(b.entity_kind);
      }
      return a.entity_id.localeCompare(b.entity_id);
    });
}
