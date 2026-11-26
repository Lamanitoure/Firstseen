import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import {
  getCertaintyByRank,
  type ConflictingClaimResult,
  type FirstSeenResult,
  type GraphBackend,
  type LineageConfidenceResult,
  type PathToCountryResult,
  type PlatformBridgeResult,
  type RelatedTrendResult,
} from "../core/reference";
import { populateRelateDb } from "./builder";
import { executeCypher, type RelateDb } from "./relate";
import { createNodeRelateDb, loadCypherRule } from "./relate-node";

export type RuleMap = {
  first_seen: string;
  path_to_country: string;
  lineage_confidence: string;
  conflicting_claims: string;
  platform_bridges: string;
  related_trends: string;
};

export function loadDefaultRules(): RuleMap {
  return {
    first_seen: loadCypherRule("first_seen"),
    path_to_country: loadCypherRule("path_to_country"),
    lineage_confidence: loadCypherRule("lineage_confidence"),
    conflicting_claims: loadCypherRule("conflicting_claims"),
    platform_bridges: loadCypherRule("platform_bridges"),
    related_trends: loadCypherRule("related_trends"),
  };
}

export class RelateBackend implements GraphBackend {
  constructor(
    private readonly db: RelateDb,
    private readonly config: AppConfig,
    private readonly rules: RuleMap
  ) {}

  static fromTrends(
    trends: Trend[],
    config: AppConfig,
    rules: RuleMap = loadDefaultRules()
  ): RelateBackend {
    const db = createNodeRelateDb(false);
    populateRelateDb(db, trends, config);
    return new RelateBackend(db, config, rules);
  }

  close(): void {
    this.db.free();
  }

  firstSeen(trendId: string): FirstSeenResult | null {
    const res = executeCypher<{ id: string; published: string }>(
      this.db,
      this.rules.first_seen,
      { trend: trendId }
    );
    const row = res.rows[0];
    if (!row) return null;
    return { id: String(row.id), published: String(row.published) };
  }

  pathToCountry(trendId: string, country: string): PathToCountryResult | null {
    const res = executeCypher<{ chain: string[]; n: number }>(
      this.db,
      this.rules.path_to_country,
      { trend: trendId, country: country.toUpperCase() }
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      chain: Array.isArray(row.chain) ? row.chain.map(String) : [],
      n: Number(row.n),
    };
  }

  lineageConfidence(
    trendId: string,
    country: string
  ): LineageConfidenceResult | null {
    const res = executeCypher<{
      chain: string[];
      ranks: number[];
      availabilities: string[];
      archive_urls: string[];
      n: number;
    }>(this.db, this.rules.lineage_confidence, {
      trend: trendId,
      country: country.toUpperCase(),
    });
    const row = res.rows[0];
    if (!row) return null;

    const chain = Array.isArray(row.chain) ? row.chain.map(String) : [];
    const ranks = Array.isArray(row.ranks) ? row.ranks.map(Number) : [];
    const availabilities = Array.isArray(row.availabilities)
      ? row.availabilities.map(String)
      : [];
    const archiveUrls = Array.isArray(row.archive_urls)
      ? row.archive_urls.map((u) => (u ? String(u) : ""))
      : [];

    const minRank = ranks.length > 0 ? Math.min(...ranks) : 1;
    let availableOrArchived = 0;
    for (let i = 0; i < chain.length; i += 1) {
      if (availabilities[i] === "available" || Boolean(archiveUrls[i])) {
        availableOrArchived += 1;
      }
    }

    const totalSteps = chain.length;
    return {
      chain,
      min_rank: minRank,
      weakest_certainty: getCertaintyByRank(minRank, this.config),
      total_steps: totalSteps,
      available_or_archived: availableOrArchived,
      availability_ratio:
        totalSteps > 0 ? Number((availableOrArchived / totalSteps).toFixed(3)) : 0,
    };
  }

  conflictingClaims(trendId: string): ConflictingClaimResult[] {
    const res = executeCypher<{
      id: string;
      by: string;
      certainty: string;
      contradicted_by: string[];
      structural_conflict: boolean;
    }>(this.db, this.rules.conflicting_claims, { trend: trendId });

    return res.rows.map((row) => ({
      id: String(row.id),
      by: String(row.by),
      certainty: String(row.certainty),
      contradicted_by: Array.isArray(row.contradicted_by)
        ? row.contradicted_by.map(String).sort()
        : [],
      structural_conflict: Boolean(row.structural_conflict),
    }));
  }

  platformBridges(trendId: string): PlatformBridgeResult[] {
    const res = executeCypher<{
      from_id: string;
      to_id: string;
      derive_type: string;
      from_country: string | null;
      to_country: string | null;
      from_platform: string;
      to_platform: string;
      published: string;
    }>(this.db, this.rules.platform_bridges, { trend: trendId });

    return res.rows.map((row) => ({
      from_id: String(row.from_id),
      to_id: String(row.to_id),
      derive_type: String(row.derive_type),
      from_country: row.from_country ? String(row.from_country) : null,
      to_country: row.to_country ? String(row.to_country) : null,
      from_platform: String(row.from_platform),
      to_platform: String(row.to_platform),
      published: String(row.published),
    }));
  }

  relatedTrends(trendId: string): RelatedTrendResult[] {
    const res = executeCypher<{
      trend_id: string;
      kind: "motif" | "creator" | "account";
      value: string;
    }>(this.db, this.rules.related_trends, { trend: trendId });

    const byTrend = new Map<string, RelatedTrendResult["reasons"]>();
    for (const row of res.rows) {
      const tid = String(row.trend_id);
      if (!byTrend.has(tid)) {
        byTrend.set(tid, []);
      }
      byTrend.get(tid)!.push({
        kind: row.kind,
        value: String(row.value),
      });
    }

    return Array.from(byTrend.entries())
      .map(([tid, reasons]) => ({
        trend_id: tid,
        reasons: reasons.sort((a, b) =>
          `${a.kind}:${a.value}`.localeCompare(`${b.kind}:${b.value}`)
        ),
      }))
      .sort((a, b) => a.trend_id.localeCompare(b.trend_id));
  }
}
