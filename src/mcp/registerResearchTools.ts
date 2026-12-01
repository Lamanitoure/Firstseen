import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  findOrigin,
  findTrend,
  pathBetween,
  relatedTrendsAnswer,
} from "../core/answers";
import { pickLocalizedText, pickOriginalText } from "../core/iso";
import { ARCHIVE_GRAPH_SCHEMA } from "../graph/readOnlyQuery";
import type { ArchiveMcpContext } from "./archiveContext";
import { jsonResult } from "./result";

/** Registers read-only archive discovery and Relate graph exploration tools. */
export function registerResearchTools(
  server: McpServer,
  ctx: ArchiveMcpContext
): void {
  server.registerTool("archive_status", {
    description: "Report the active First Seen archive and Relate graph context: schema version, locales, record counts, and available agent capabilities.",
    inputSchema: {},
  }, async () => {
    const trends = ctx.getTrends();
    return jsonResult({
      engine: "Relate WASM",
      schema_version: ctx.config.schema_version,
      default_locale: ctx.config.default_locale,
      locales: ctx.locales,
      records: {
        trends: trends.length,
        contents: trends.reduce((total, trend) => total + trend.contents.length, 0),
        creators: trends.reduce((total, trend) => total + trend.creators.length, 0),
        claims: trends.reduce((total, trend) => total + trend.claims.length, 0),
      },
      capabilities: ["read_only_cypher", "atomic_proposals", "signal_moderation", "archive_cross_check"],
    });
  });

  server.registerTool("get_graph_schema", {
    description: "Return the labels, properties, and relationship directions in the active Relate graph projection.",
    inputSchema: {},
  }, async () => jsonResult(ARCHIVE_GRAPH_SCHEMA));

  server.registerTool("query_graph", {
    description: "Execute one bounded, read-only Cypher MATCH query directly against the active Relate graph. The query must end with LIMIT 1..100; mutations and procedures are rejected.",
    inputSchema: {
      query: z.string().min(1).max(8_000).describe("One MATCH or OPTIONAL MATCH query ending in LIMIT 1..100, for example: MATCH (t:Trend) RETURN t.id AS id LIMIT 20"),
    },
  }, async ({ query }) => {
    const backend = ctx.getBackend();
    if (!backend.executeReadOnlyCypher) {
      return jsonResult({ error: "Relate graph querying is unavailable." }, true);
    }
    try {
      return jsonResult({ engine: "Relate WASM", result: backend.executeReadOnlyCypher(query) });
    } catch (error) {
      return jsonResult({ error: error instanceof Error ? error.message : "Graph query failed." }, true);
    }
  });

  server.registerTool("find_origin", {
    description: "Find the earliest documented trace of a cultural trend by name, alias, creator, or URL. Always states 'not_documented' when absent.",
    inputSchema: {
      query: z.string().min(1).describe("Trend name, alias, creator, or social URL"),
      lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
    },
  }, async ({ query, lang }) => {
    const activeLang = ctx.resolveLang(lang);
    return jsonResult(findOrigin(query, ctx.getTrends(), ctx.getBackend(), ctx.config, {
      lang: activeLang,
      siteUrl: ctx.siteUrl,
      interpretation: ctx.resolveInterpretation(activeLang),
    }));
  });

  server.registerTool("path_between", {
    description: "Trace the chronological propagation path from the earliest documented clip to the earliest appearance in a target ISO 3166-1 alpha-2 country, including weakest-link lineage confidence.",
    inputSchema: {
      query: z.string().min(1).describe("Trend name, alias, creator, or URL"),
      country: z.string().length(2).describe("Target ISO 3166-1 alpha-2 country code (e.g. FR, NG, JP)"),
      lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
    },
  }, async ({ query, country, lang }) => {
    const activeLang = ctx.resolveLang(lang);
    return jsonResult(pathBetween(query, country, ctx.getTrends(), ctx.getBackend(), ctx.config, {
      lang: activeLang,
      siteUrl: ctx.siteUrl,
      interpretation: ctx.resolveInterpretation(activeLang),
    }));
  });

  server.registerTool("related_trends", {
    description: "Find other documented trends connected by shared motifs, cross-trend creators, or shared accounts.",
    inputSchema: {
      trend: z.string().min(1).describe("Trend ID or name"),
      lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
    },
  }, async ({ trend, lang }) => {
    const activeLang = ctx.resolveLang(lang);
    return jsonResult(relatedTrendsAnswer(trend, ctx.getTrends(), ctx.getBackend(), ctx.config, {
      interpretation: ctx.resolveInterpretation(activeLang),
    }));
  });

  server.registerTool("graph_hubs", {
    description: "Rank recurring creators, motifs, platforms, and countries that bridge multiple documented trends.",
    inputSchema: { lang: z.string().optional().describe("Locale code (e.g. en, fr)") },
  }, async ({ lang }) => {
    const activeLang = ctx.resolveLang(lang);
    return jsonResult({
      interpretation: ctx.resolveInterpretation(activeLang),
      hubs: ctx.getBackend().crossTrendHubs?.() ?? [],
    });
  });

  server.registerTool("get_trend", {
    description: "Retrieve the full documented Trend record (steps, creators, sources, conflicting claims) by trend ID, name, alias, or content URL.",
    inputSchema: {
      query: z.string().min(1).describe("Trend ID, name, alias, or social URL"),
      lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
    },
  }, async ({ query, lang }) => {
    const activeLang = ctx.resolveLang(lang);
    const trend = findTrend(query, ctx.getTrends(), ctx.config);
    if (!trend) {
      return jsonResult({ status: "not_documented", query, trend: null, interpretation: ctx.resolveInterpretation(activeLang) });
    }
    const base = ctx.siteUrl.replace(/\/+$/, "");
    return jsonResult({
      status: "documented",
      query,
      permalink: `${base}/${activeLang}/trend/${trend.id}/`,
      trend,
      interpretation: ctx.resolveInterpretation(activeLang),
    });
  });

  server.registerTool("search_trends", {
    description: "Search documented cultural trends by keyword, kind, motif, country, or platform.",
    inputSchema: {
      query: z.string().optional().describe("Free text matching name, alias, summary, or creator"),
      kind: z.string().optional().describe("Trend kind ID (e.g. dance, sound, meme)"),
      motif: z.string().optional().describe("Motif ID (e.g. motif:loop)"),
      country: z.string().optional().describe("ISO 3166-1 alpha-2 country code"),
      platform: z.string().optional().describe("Platform ID (e.g. tiktok, youtube)"),
      lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
      limit: z.number().int().min(1).max(50).optional().describe("Maximum results (default 20)"),
    },
  }, async ({ query, kind, motif, country, platform, lang, limit }) => {
    const activeLang = ctx.resolveLang(lang);
    const q = (query ?? "").trim().toLowerCase();
    const targetCountry = (country ?? "").trim().toUpperCase();
    const targetKind = (kind ?? "").trim().toLowerCase();
    const targetMotif = (motif ?? "").trim().toLowerCase();
    const targetPlatform = (platform ?? "").trim().toLowerCase();
    const matches = ctx.getTrends().filter((trend) => {
      if (targetKind && trend.kind.toLowerCase() !== targetKind) return false;
      if (targetMotif && !trend.motifs.some((item) => item.toLowerCase() === targetMotif)) return false;
      if (targetCountry && !trend.contents.some((item) => (item.country ?? "").toUpperCase() === targetCountry)) return false;
      if (targetPlatform && !trend.contents.some((item) => item.platform.toLowerCase() === targetPlatform)) return false;
      if (!q) return true;
      return [trend.id, ...Object.values(trend.names), ...Object.values(trend.summary), ...trend.aliases, ...trend.motifs, ...trend.creators.map((creator) => creator.display)]
        .join(" ").toLowerCase().includes(q);
    });
    const results = matches.slice(0, limit ?? 20).map((trend) => {
      const first = [...trend.contents].sort((a, b) => a.published.localeCompare(b.published))[0];
      return {
        id: trend.id,
        kind: trend.kind,
        name: pickOriginalText(trend.names, trend.name_origin_locale),
        summary: pickLocalizedText(trend.summary, activeLang, ctx.config.default_locale),
        motifs: trend.motifs,
        first_seen: first ? { published: first.published, platform: first.platform, country: first.country ?? null, certainty: first.certainty } : null,
        step_count: trend.contents.length,
      };
    });
    return jsonResult({ total: matches.length, returned: results.length, results, interpretation: ctx.resolveInterpretation(activeLang) });
  });
}
