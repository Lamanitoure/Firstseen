import type { AppConfig } from "../schema/config.schema";
import type { Content, Trend } from "../schema/trend.schema";

export interface FirstSeenResult {
  id: string;
  published: string;
}

export interface PathToCountryResult {
  chain: string[];
  n: number;
}

export interface LineageConfidenceResult {
  chain: string[];
  min_rank: number;
  weakest_certainty: string;
  total_steps: number;
  available_or_archived: number;
  availability_ratio: number;
}

export interface ConflictingClaimResult {
  id: string;
  by: string;
  certainty: string;
  contradicted_by: string[];
  structural_conflict: boolean;
}

export interface PlatformBridgeResult {
  from_id: string;
  to_id: string;
  derive_type: string;
  from_country: string | null;
  to_country: string | null;
  from_platform: string;
  to_platform: string;
  published: string;
}

export interface RelatedTrendResult {
  trend_id: string;
  reasons: Array<{
    kind: "motif" | "creator" | "account";
    value: string;
  }>;
}

export interface CrossTrendHubResult {
  entity_kind: "creator" | "motif" | "platform" | "country";
  entity_id: string;
  label: string;
  global_ref: string;
  trend_ids: string[];
  trend_count: number;
  clip_count: number;
}

export interface RecurringCreatorResult {
  creator_uid: string;
  display: string;
  global_ref: string;
  trend_accounts: string[];
  other_trends: string[];
}

export interface GraphBackend {
  firstSeen(trendId: string): FirstSeenResult | null;
  pathToCountry(trendId: string, country: string): PathToCountryResult | null;
  lineageConfidence(trendId: string, country: string): LineageConfidenceResult | null;
  conflictingClaims(trendId: string): ConflictingClaimResult[];
  platformBridges(trendId: string): PlatformBridgeResult[];
  relatedTrends(trendId: string): RelatedTrendResult[];
  crossTrendHubs?(): CrossTrendHubResult[];
  recurringCreators?(trendId: string): RecurringCreatorResult[];
  executeReadOnlyCypher?(query: string): {
    columns: string[];
    rows: Record<string, unknown>[];
    stats: Record<string, number>;
  };
}

export function getCertaintyRankMap(config: AppConfig): Map<string, number> {
  const map = new Map<string, number>();
  for (const level of config.taxonomy.certainty_levels) {
    map.set(level.id, level.rank);
  }
  return map;
}

export function getCertaintyByRank(rank: number, config: AppConfig): string {
  const levels = config.taxonomy.certainty_levels;
  const found = levels.find((lvl) => lvl.rank === rank);
  if (found) return found.id;
  const lowest = [...levels].sort((a, b) => a.rank - b.rank)[0];
  return lowest?.id ?? "";
}

function compareContentChronological(a: Content, b: Content): number {
  if (a.published !== b.published) {
    return a.published < b.published ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function findLongestAncestorChain(
  leaf: Content,
  byId: Map<string, Content>
): string[] {
  let bestChain: string[] = [leaf.id];

  const dfs = (current: Content, path: string[]) => {
    if (current.derives_from.length === 0) {
      if (
        path.length > bestChain.length ||
        (path.length === bestChain.length && path.join(",") < bestChain.join(","))
      ) {
        bestChain = [...path];
      }
      return;
    }

    let progressed = false;
    for (const edge of current.derives_from) {
      if (path.includes(edge.id)) continue;
      const parent = byId.get(edge.id);
      if (!parent) continue;
      progressed = true;
      path.push(parent.id);
      dfs(parent, path);
      path.pop();
    }

    if (!progressed && path.length > bestChain.length) {
      bestChain = [...path];
    }
  };

  dfs(leaf, [leaf.id]);
  return bestChain;
}

export function firstSeenRef(trend: Trend): FirstSeenResult | null {
  if (trend.contents.length === 0) return null;
  const sorted = [...trend.contents].sort(compareContentChronological);
  const first = sorted[0];
  return { id: first.id, published: first.published };
}

export function pathToCountryRef(
  trend: Trend,
  countryCode: string
): PathToCountryResult | null {
  const normalizedCountry = countryCode.toUpperCase();
  const candidates = trend.contents
    .filter((c) => c.country?.toUpperCase() === normalizedCountry)
    .sort(compareContentChronological);

  if (candidates.length === 0) return null;

  const byId = new Map(trend.contents.map((c) => [c.id, c]));
  const chain = findLongestAncestorChain(candidates[0], byId);
  return {
    chain,
    n: chain.length - 1,
  };
}

export function lineageConfidenceRef(
  trend: Trend,
  countryCode: string,
  config: AppConfig
): LineageConfidenceResult | null {
  const path = pathToCountryRef(trend, countryCode);
  if (!path) return null;

  const rankMap = getCertaintyRankMap(config);
  const byId = new Map(trend.contents.map((c) => [c.id, c]));

  let minRank = Infinity;
  let availableOrArchived = 0;

  for (const contentId of path.chain) {
    const content = byId.get(contentId);
    if (!content) continue;
    const rank = rankMap.get(content.certainty) ?? 1;
    if (rank < minRank) {
      minRank = rank;
    }
    if (content.availability === "available" || Boolean(content.archive_url)) {
      availableOrArchived += 1;
    }
  }

  const finalRank = minRank === Infinity ? 1 : minRank;
  const totalSteps = path.chain.length;
  return {
    chain: path.chain,
    min_rank: finalRank,
    weakest_certainty: getCertaintyByRank(finalRank, config),
    total_steps: totalSteps,
    available_or_archived: availableOrArchived,
    availability_ratio: totalSteps > 0 ? Number((availableOrArchived / totalSteps).toFixed(3)) : 0,
  };
}

export function conflictingClaimsRef(trend: Trend): ConflictingClaimResult[] {
  const first = firstSeenRef(trend);
  const results: ConflictingClaimResult[] = [];

  for (const claim of trend.claims) {
    const explicitContradictions = [...claim.contradicted_by].sort();
    const creatorContents = trend.contents.filter((c) => c.creator === claim.by);
    const hasEarliest =
      first !== null &&
      creatorContents.some((c) => c.published <= first.published);
    const structuralConflict = first !== null && !hasEarliest;

    if (explicitContradictions.length > 0 || structuralConflict) {
      results.push({
        id: claim.id,
        by: claim.by,
        certainty: claim.certainty,
        contradicted_by: explicitContradictions,
        structural_conflict: structuralConflict,
      });
    }
  }

  return results.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function platformBridgesRef(trend: Trend): PlatformBridgeResult[] {
  const byId = new Map(trend.contents.map((c) => [c.id, c]));
  const bridges: PlatformBridgeResult[] = [];

  for (const child of trend.contents) {
    for (const edge of child.derives_from) {
      const parent = byId.get(edge.id);
      if (!parent) continue;
      const countryChanged =
        (parent.country ?? null) !== (child.country ?? null);
      const platformChanged = parent.platform !== child.platform;
      if (countryChanged || platformChanged) {
        bridges.push({
          from_id: parent.id,
          to_id: child.id,
          derive_type: edge.type,
          from_country: parent.country ?? null,
          to_country: child.country ?? null,
          from_platform: parent.platform,
          to_platform: child.platform,
          published: child.published,
        });
      }
    }
  }

  return bridges.sort((a, b) => {
    if (a.published !== b.published) return a.published < b.published ? -1 : 1;
    if (a.from_id !== b.from_id) return a.from_id < b.from_id ? -1 : 1;
    return a.to_id < b.to_id ? -1 : a.to_id > b.to_id ? 1 : 0;
  });
}

export function relatedTrendsRef(
  targetTrend: Trend,
  allTrends: Trend[]
): RelatedTrendResult[] {
  const targetMotifs = new Set(targetTrend.motifs);
  const targetCreatorRefs = new Set(
    targetTrend.creators.map((c) => c.ref).filter((r): r is string => Boolean(r))
  );
  const targetAccounts = new Set(
    targetTrend.contents.map((c) => `${c.platform}:${c.account.toLowerCase()}`)
  );

  const results: RelatedTrendResult[] = [];

  for (const other of allTrends) {
    if (other.id === targetTrend.id) continue;
    const reasons: RelatedTrendResult["reasons"] = [];

    for (const motif of other.motifs) {
      if (targetMotifs.has(motif)) {
        reasons.push({ kind: "motif", value: motif });
      }
    }
    for (const creator of other.creators) {
      if (creator.ref && targetCreatorRefs.has(creator.ref)) {
        reasons.push({ kind: "creator", value: creator.ref });
      }
    }
    const seenAccounts = new Set<string>();
    for (const content of other.contents) {
      const key = `${content.platform}:${content.account.toLowerCase()}`;
      if (targetAccounts.has(key) && !seenAccounts.has(key)) {
        seenAccounts.add(key);
        reasons.push({ kind: "account", value: key });
      }
    }

    if (reasons.length > 0) {
      reasons.sort((a, b) =>
        `${a.kind}:${a.value}`.localeCompare(`${b.kind}:${b.value}`)
      );
      results.push({ trend_id: other.id, reasons });
    }
  }

  return results.sort((a, b) => a.trend_id.localeCompare(b.trend_id));
}

export class ReferenceBackend implements GraphBackend {
  private readonly trendMap: Map<string, Trend>;

  constructor(
    private readonly trends: Trend[],
    private readonly config: AppConfig
  ) {
    this.trendMap = new Map(trends.map((t) => [t.id, t]));
  }

  firstSeen(trendId: string): FirstSeenResult | null {
    const trend = this.trendMap.get(trendId);
    return trend ? firstSeenRef(trend) : null;
  }

  pathToCountry(trendId: string, country: string): PathToCountryResult | null {
    const trend = this.trendMap.get(trendId);
    return trend ? pathToCountryRef(trend, country) : null;
  }

  lineageConfidence(
    trendId: string,
    country: string
  ): LineageConfidenceResult | null {
    const trend = this.trendMap.get(trendId);
    return trend ? lineageConfidenceRef(trend, country, this.config) : null;
  }

  conflictingClaims(trendId: string): ConflictingClaimResult[] {
    const trend = this.trendMap.get(trendId);
    return trend ? conflictingClaimsRef(trend) : [];
  }

  platformBridges(trendId: string): PlatformBridgeResult[] {
    const trend = this.trendMap.get(trendId);
    return trend ? platformBridgesRef(trend) : [];
  }

  relatedTrends(trendId: string): RelatedTrendResult[] {
    const trend = this.trendMap.get(trendId);
    return trend ? relatedTrendsRef(trend, this.trends) : [];
  }
}
