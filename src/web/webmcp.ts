import { findOrigin, pathBetween, relatedTrendsAnswer } from "../core/answers";
import { pickOriginalText } from "../core/iso";
import { normalizeUrl } from "../core/normalize";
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
import { executeCypher } from "../graph/relate";
import type { Trend } from "../schema/trend.schema";
import type {
  AppConfig,
  ArchiveIndexPayload,
  ExportedTrendPayload,
} from "./types";
import { findRuleById, getRelateRuntime } from "./utils/relateRuntime";

interface ModelContextToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool: (tool: ModelContextToolSpec) => void;
    unregisterTool?: (name: string) => void;
  };
}

function matchIndexEntryId(
  query: string,
  indexData: ArchiveIndexPayload,
  config: AppConfig
): string | null {
  const raw = query.trim();
  if (!raw) return null;

  const canonical = normalizeUrl(raw, config.platforms);
  if (canonical && indexData.urls[canonical]) {
    return indexData.urls[canonical];
  }

  const lower = raw.toLowerCase();
  for (const entry of indexData.trends) {
    if (entry.id.toLowerCase() === lower) return entry.id;
    if (Object.values(entry.names).some((n) => n.trim().toLowerCase() === lower)) {
      return entry.id;
    }
    if (entry.aliases.some((a) => a.trim().toLowerCase() === lower)) {
      return entry.id;
    }
  }
  for (const entry of indexData.trends) {
    if (entry.id.toLowerCase().includes(lower)) return entry.id;
    if (Object.values(entry.names).some((n) => n.toLowerCase().includes(lower))) {
      return entry.id;
    }
    if (entry.aliases.some((a) => a.toLowerCase().includes(lower))) {
      return entry.id;
    }
    if (entry.creators.some((c) => c.display.toLowerCase().includes(lower))) {
      return entry.id;
    }
  }
  return null;
}

async function loadTrendById(trendId: string): Promise<Trend | null> {
  const res = await fetch(`/data/${encodeURIComponent(trendId)}.json`);
  if (!res.ok) return null;
  const payload = (await res.json()) as ExportedTrendPayload;
  return {
    fixture: payload.fixture,
    id: payload.id,
    kind: payload.kind,
    names: payload.names,
    name_origin_locale: payload.name_origin_locale,
    aliases: payload.aliases,
    motifs: payload.motifs,
    summary: payload.summary,
    creators: payload.creators,
    contents: payload.contents,
    claims: payload.claims,
  };
}

async function createBrowserRelateBackend(
  config: AppConfig
): Promise<GraphBackend> {
  const { db, manifest } = await getRelateRuntime();
  const rule = (id: Parameters<typeof findRuleById>[1]): string => {
    const found = findRuleById(manifest, id);
    if (!found) throw new Error(`Missing Cypher rule "${id}" in rules manifest`);
    return found.cypher;
  };

  return {
    firstSeen(trendId: string): FirstSeenResult | null {
      const res = executeCypher<{ id: string; published: string }>(
        db,
        rule("first_seen"),
        { trend: trendId }
      );
      const row = res.rows[0];
      return row ? { id: String(row.id), published: String(row.published) } : null;
    },

    pathToCountry(trendId: string, country: string): PathToCountryResult | null {
      const res = executeCypher<{ chain: string[]; n: number }>(
        db,
        rule("path_to_country"),
        { trend: trendId, country: country.toUpperCase() }
      );
      const row = res.rows[0];
      return row
        ? {
            chain: Array.isArray(row.chain) ? row.chain.map(String) : [],
            n: Number(row.n),
          }
        : null;
    },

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
      }>(db, rule("lineage_confidence"), {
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
        weakest_certainty: getCertaintyByRank(minRank, config),
        total_steps: totalSteps,
        available_or_archived: availableOrArchived,
        availability_ratio:
          totalSteps > 0 ? Number((availableOrArchived / totalSteps).toFixed(3)) : 0,
      };
    },

    conflictingClaims(trendId: string): ConflictingClaimResult[] {
      const res = executeCypher<{
        id: string;
        by: string;
        certainty: string;
        contradicted_by: string[];
        structural_conflict: boolean;
      }>(db, rule("conflicting_claims"), { trend: trendId });
      return res.rows.map((row) => ({
        id: String(row.id),
        by: String(row.by),
        certainty: String(row.certainty),
        contradicted_by: Array.isArray(row.contradicted_by)
          ? row.contradicted_by.map(String).sort()
          : [],
        structural_conflict: Boolean(row.structural_conflict),
      }));
    },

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
      }>(db, rule("platform_bridges"), { trend: trendId });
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
    },

    relatedTrends(trendId: string): RelatedTrendResult[] {
      const res = executeCypher<{
        trend_id: string;
        kind: "motif" | "creator" | "account";
        value: string;
      }>(db, rule("related_trends"), { trend: trendId });
      const byTrend = new Map<string, RelatedTrendResult["reasons"]>();
      for (const row of res.rows) {
        const tid = String(row.trend_id);
        if (!byTrend.has(tid)) byTrend.set(tid, []);
        byTrend.get(tid)!.push({ kind: row.kind, value: String(row.value) });
      }
      return Array.from(byTrend.entries())
        .map(([tid, reasons]) => ({
          trend_id: tid,
          reasons: reasons.sort((a, b) =>
            `${a.kind}:${a.value}`.localeCompare(`${b.kind}:${b.value}`)
          ),
        }))
        .sort((a, b) => a.trend_id.localeCompare(b.trend_id));
    },
  };
}

export function registerWebMcpTools(
  indexData: ArchiveIndexPayload,
  config: AppConfig,
  lang: string,
  interpretation?: string
): () => void {
  const nav = navigator as NavigatorWithModelContext;
  if (!nav.modelContext || typeof nav.modelContext.registerTool !== "function") {
    return () => {};
  }

  const siteUrl = window.location.origin;

  const resolveMatchedTrends = async (query: string): Promise<Trend[]> => {
    const matchedId = matchIndexEntryId(query, indexData, config);
    if (!matchedId) return [];
    const trend = await loadTrendById(matchedId);
    return trend ? [trend] : [];
  };

  const tools: ModelContextToolSpec[] = [
    {
      name: "find_origin",
      description:
        "Find the earliest documented appearance of a trend by name, alias, creator, or URL.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          lang: { type: "string" },
        },
        required: ["query"],
      },
      execute: async (args) => {
        const query = String(args.query ?? "");
        const targetLang = typeof args.lang === "string" ? args.lang : lang;
        const [trends, backend] = await Promise.all([
          resolveMatchedTrends(query),
          createBrowserRelateBackend(config),
        ]);
        return findOrigin(query, trends, backend, config, {
          lang: targetLang,
          siteUrl,
          interpretation,
        });
      },
    },
    {
      name: "path_between",
      description:
        "Trace the chronological propagation chain from earliest documented trace to an ISO 3166-1 alpha-2 country.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          country: { type: "string" },
          lang: { type: "string" },
        },
        required: ["query", "country"],
      },
      execute: async (args) => {
        const query = String(args.query ?? "");
        const country = String(args.country ?? "");
        const targetLang = typeof args.lang === "string" ? args.lang : lang;
        const [trends, backend] = await Promise.all([
          resolveMatchedTrends(query),
          createBrowserRelateBackend(config),
        ]);
        return pathBetween(query, country, trends, backend, config, {
          lang: targetLang,
          siteUrl,
          interpretation,
        });
      },
    },
    {
      name: "related_trends",
      description:
        "Find other documented trends connected by shared motifs, cross-trend creators, or shared accounts.",
      inputSchema: {
        type: "object",
        properties: {
          trend: { type: "string" },
        },
        required: ["trend"],
      },
      execute: async (args) => {
        const query = String(args.trend ?? "");
        const [trends, backend] = await Promise.all([
          resolveMatchedTrends(query),
          createBrowserRelateBackend(config),
        ]);
        const answer = relatedTrendsAnswer(query, trends, backend, config, {
          interpretation,
        });
        return {
          ...answer,
          related: answer.related.map((rel) => {
            const entry = indexData.trends.find((e) => e.id === rel.trend_id);
            return {
              ...rel,
              ...(entry
                ? { name: pickOriginalText(entry.names, entry.name_origin_locale) }
                : {}),
            };
          }),
        };
      },
    },
  ];

  for (const tool of tools) {
    try {
      nav.modelContext.registerTool(tool);
    } catch {
      // Ignore duplicate registration across hot navigation
    }
  }

  return () => {
    for (const tool of tools) {
      try {
        nav.modelContext?.unregisterTool?.(tool.name);
      } catch {
        // Ignore cleanup failures
      }
    }
  };
}
