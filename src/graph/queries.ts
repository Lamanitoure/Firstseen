import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import {
  getCertaintyByRank,
  type ConflictingClaimResult,
  type CrossTrendHubResult,
  type FirstSeenResult,
  type GraphBackend,
  type LineageConfidenceResult,
  type PathToCountryResult,
  type PlatformBridgeResult,
  type RecurringCreatorResult,
  type RelatedTrendResult,
} from "../core/reference";
import { populateRelateDb } from "./builder";
import { executeCypher, type RelateDb } from "./relate";
import { createNodeRelateDb, loadCypherRule } from "./relate-node";
import { validateReadOnlyCypher } from "./readOnlyQuery";

export type RuleMap = {
  first_seen: string;
  path_to_country: string;
  lineage_confidence: string;
  conflicting_claims: string;
  platform_bridges: string;
  related_trends: string;
  cross_trend_hubs: string;
  recurring_creators: string;
};

export interface RuleManifestEntry {
  id: keyof RuleMap | "global_connections" | "global_creators";
  scope: "trend" | "country" | "global";
  source_file: string | null;
  cypher: string;
}

export interface RuleManifestPayload {
  max_derivation_depth: number;
  rules: RuleManifestEntry[];
}

export function loadDefaultRules(): RuleMap {
  return {
    first_seen: loadCypherRule("first_seen"),
    path_to_country: loadCypherRule("path_to_country"),
    lineage_confidence: loadCypherRule("lineage_confidence"),
    conflicting_claims: loadCypherRule("conflicting_claims"),
    platform_bridges: loadCypherRule("platform_bridges"),
    related_trends: loadCypherRule("related_trends"),
    cross_trend_hubs: loadCypherRule("cross_trend_hubs"),
    recurring_creators: loadCypherRule("recurring_creators"),
  };
}

export function loadRuleManifest(config: AppConfig): RuleManifestPayload {
  const rules = loadDefaultRules();
  return {
    max_derivation_depth: config.max_derivation_depth,
    rules: [
      {
        id: "first_seen",
        scope: "trend",
        source_file: "rules/first_seen.cypher",
        cypher: rules.first_seen,
      },
      {
        id: "path_to_country",
        scope: "country",
        source_file: "rules/path_to_country.cypher",
        cypher: rules.path_to_country,
      },
      {
        id: "lineage_confidence",
        scope: "country",
        source_file: "rules/lineage_confidence.cypher",
        cypher: rules.lineage_confidence,
      },
      {
        id: "conflicting_claims",
        scope: "trend",
        source_file: "rules/conflicting_claims.cypher",
        cypher: rules.conflicting_claims,
      },
      {
        id: "platform_bridges",
        scope: "trend",
        source_file: "rules/platform_bridges.cypher",
        cypher: rules.platform_bridges,
      },
      {
        id: "related_trends",
        scope: "trend",
        source_file: "rules/related_trends.cypher",
        cypher: rules.related_trends,
      },
      {
        id: "recurring_creators",
        scope: "trend",
        source_file: "rules/recurring_creators.cypher",
        cypher: rules.recurring_creators,
      },
      {
        id: "cross_trend_hubs",
        scope: "global",
        source_file: "rules/cross_trend_hubs.cypher",
        cypher: rules.cross_trend_hubs,
      },
      {
        id: "global_connections",
        scope: "global",
        source_file: null,
        cypher: [
          "MATCH (t:Trend)<-[:PART_OF]-(c:Content)-[:POSTED_ON]->(p:Platform)",
          "OPTIONAL MATCH (c)-[:DOCUMENTED_IN]->(co:Country)",
          "RETURN t.id AS trend_id, t.name_original AS trend, p.name AS platform, collect(DISTINCT co.code) AS countries, count(DISTINCT c) AS steps",
          "ORDER BY steps DESC, trend_id ASC",
        ].join("\n"),
      },
      {
        id: "global_creators",
        scope: "global",
        source_file: null,
        cypher: [
          "MATCH (cr:Creator)<-[:BELONGS_TO]-(a:Account)<-[:POSTED_BY]-(c:Content)-[:PART_OF]->(t:Trend)",
          "RETURN cr.uid AS creator_uid, cr.display AS creator, collect(DISTINCT t.id) AS trends, collect(DISTINCT a.uid) AS accounts",
          "ORDER BY creator ASC",
        ].join("\n"),
      },
    ],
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

  executeReadOnlyCypher(query: string): {
    columns: string[];
    rows: Record<string, unknown>[];
    stats: Record<string, number>;
  } {
    return executeCypher(this.db, validateReadOnlyCypher(query));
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

  crossTrendHubs(): CrossTrendHubResult[] {
    const res = executeCypher<{
      entity_kind: "creator" | "motif" | "platform" | "country";
      entity_id: string;
      label: string;
      global_ref: string;
      trend_ids: string[];
      trend_count: number;
      clip_count: number;
    }>(this.db, this.rules.cross_trend_hubs);

    return res.rows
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
  }

  recurringCreators(trendId: string): RecurringCreatorResult[] {
    const res = executeCypher<{
      creator_uid: string;
      display: string;
      global_ref: string;
      trend_accounts: string[];
      other_trends: string[];
    }>(this.db, this.rules.recurring_creators, { trend: trendId });

    return res.rows.map((row) => ({
      creator_uid: String(row.creator_uid),
      display: String(row.display),
      global_ref: String(row.global_ref ?? ""),
      trend_accounts: Array.isArray(row.trend_accounts)
        ? row.trend_accounts.map(String).sort()
        : [],
      other_trends: Array.isArray(row.other_trends)
        ? row.other_trends.map(String).sort()
        : [],
    }));
  }
}
