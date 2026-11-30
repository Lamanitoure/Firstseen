import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  findOrigin,
  findTrend,
  pathBetween,
  relatedTrendsAnswer,
} from "../core/answers";
import { pickLocalizedText, pickOriginalText } from "../core/iso";
import { runServerCrossCheck } from "../submissions/crossCheck";
import { ArchiveProposalCommandSchema } from "../submissions/proposal";
import { SubmissionServiceError } from "../submissions/service";
import { SignalServiceError } from "../submissions/signalService";
import { probeUrlReachability } from "../submissions/urlProber";
import { ARCHIVE_GRAPH_SCHEMA } from "../graph/readOnlyQuery";
import type { ArchiveMcpContext } from "./archiveContext";

function jsonResult(payload: unknown, isError = false) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

export function registerFirstSeenTools(
  server: McpServer,
  ctx: ArchiveMcpContext
): void {
  server.registerTool(
    "archive_status",
    {
      description:
        "Report the active First Seen archive and Relate graph context: schema version, locales, record counts, and available agent capabilities.",
      inputSchema: {},
    },
    async () => {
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
        capabilities: [
          "read_only_cypher",
          "atomic_proposals",
          "signal_moderation",
          "archive_cross_check",
        ],
      });
    }
  );

  server.registerTool(
    "get_graph_schema",
    {
      description:
        "Return the labels, properties, and relationship directions in the active Relate graph projection.",
      inputSchema: {},
    },
    async () => jsonResult(ARCHIVE_GRAPH_SCHEMA)
  );

  server.registerTool(
    "query_graph",
    {
      description:
        "Execute one bounded, read-only Cypher MATCH query directly against the active Relate graph. The query must end with LIMIT 1..100; mutations and procedures are rejected.",
      inputSchema: {
        query: z.string().min(1).max(8_000).describe(
          "One MATCH or OPTIONAL MATCH query ending in LIMIT 1..100, for example: MATCH (t:Trend) RETURN t.id AS id LIMIT 20"
        ),
      },
    },
    async ({ query }) => {
      const backend = ctx.getBackend();
      if (!backend.executeReadOnlyCypher) {
        return jsonResult({ error: "Relate graph querying is unavailable." }, true);
      }
      try {
        return jsonResult({
          engine: "Relate WASM",
          result: backend.executeReadOnlyCypher(query),
        });
      } catch (err) {
        if (err instanceof Error) {
          return jsonResult({ error: err.message }, true);
        }
        return jsonResult({ error: "Graph query failed." }, true);
      }
    }
  );

  server.registerTool(
    "find_origin",
    {
      description:
        "Find the earliest documented trace of a cultural trend by name, alias, creator, or URL. Always states 'not_documented' when absent.",
      inputSchema: {
        query: z.string().min(1).describe("Trend name, alias, creator, or social URL"),
        lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
      },
    },
    async ({ query, lang }) => {
      const activeLang = ctx.resolveLang(lang);
      const answer = findOrigin(
        query,
        ctx.getTrends(),
        ctx.getBackend(),
        ctx.config,
        {
          lang: activeLang,
          siteUrl: ctx.siteUrl,
          interpretation: ctx.resolveInterpretation(activeLang),
        }
      );
      return jsonResult(answer);
    }
  );

  server.registerTool(
    "path_between",
    {
      description:
        "Trace the chronological propagation path from the earliest documented clip to the earliest appearance in a target ISO 3166-1 alpha-2 country, including weakest-link lineage confidence.",
      inputSchema: {
        query: z.string().min(1).describe("Trend name, alias, creator, or URL"),
        country: z
          .string()
          .length(2)
          .describe("Target ISO 3166-1 alpha-2 country code (e.g. FR, NG, JP)"),
        lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
      },
    },
    async ({ query, country, lang }) => {
      const activeLang = ctx.resolveLang(lang);
      const answer = pathBetween(
        query,
        country,
        ctx.getTrends(),
        ctx.getBackend(),
        ctx.config,
        {
          lang: activeLang,
          siteUrl: ctx.siteUrl,
          interpretation: ctx.resolveInterpretation(activeLang),
        }
      );
      return jsonResult(answer);
    }
  );

  server.registerTool(
    "related_trends",
    {
      description:
        "Find other documented trends connected by shared motifs, cross-trend creators, or shared accounts.",
      inputSchema: {
        trend: z.string().min(1).describe("Trend ID or name"),
        lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
      },
    },
    async ({ trend, lang }) => {
      const activeLang = ctx.resolveLang(lang);
      const answer = relatedTrendsAnswer(
        trend,
        ctx.getTrends(),
        ctx.getBackend(),
        ctx.config,
        {
          interpretation: ctx.resolveInterpretation(activeLang),
        }
      );
      return jsonResult(answer);
    }
  );

  server.registerTool(
    "graph_hubs",
    {
      description:
        "Rank recurring creators, motifs, platforms, and countries that bridge multiple documented trends.",
      inputSchema: {
        lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
      },
    },
    async ({ lang }) => {
      const activeLang = ctx.resolveLang(lang);
      const hubs = ctx.getBackend().crossTrendHubs?.() ?? [];
      return jsonResult({
        interpretation: ctx.resolveInterpretation(activeLang),
        hubs,
      });
    }
  );

  server.registerTool(
    "get_trend",
    {
      description:
        "Retrieve the full documented Trend record (steps, creators, sources, conflicting claims) by trend ID, name, alias, or content URL.",
      inputSchema: {
        query: z.string().min(1).describe("Trend ID, name, alias, or social URL"),
        lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
      },
    },
    async ({ query, lang }) => {
      const activeLang = ctx.resolveLang(lang);
      const trend = findTrend(query, ctx.getTrends(), ctx.config);
      if (!trend) {
        return jsonResult({
          status: "not_documented",
          query,
          trend: null,
          interpretation: ctx.resolveInterpretation(activeLang),
        });
      }
      const base = ctx.siteUrl.replace(/\/+$/, "");
      return jsonResult({
        status: "documented",
        query,
        permalink: `${base}/${activeLang}/trend/${trend.id}/`,
        trend,
        interpretation: ctx.resolveInterpretation(activeLang),
      });
    }
  );

  server.registerTool(
    "search_trends",
    {
      description:
        "Search documented cultural trends by keyword, kind, motif, country, or platform.",
      inputSchema: {
        query: z.string().optional().describe("Free text matching name, alias, summary, or creator"),
        kind: z.string().optional().describe("Trend kind ID (e.g. dance, sound, meme)"),
        motif: z.string().optional().describe("Motif ID (e.g. motif:loop)"),
        country: z.string().optional().describe("ISO 3166-1 alpha-2 country code"),
        platform: z.string().optional().describe("Platform ID (e.g. tiktok, youtube)"),
        lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
        limit: z.number().int().min(1).max(50).optional().describe("Maximum results (default 20)"),
      },
    },
    async ({ query, kind, motif, country, platform, lang, limit }) => {
      const activeLang = ctx.resolveLang(lang);
      const q = (query ?? "").trim().toLowerCase();
      const targetCountry = (country ?? "").trim().toUpperCase();
      const targetKind = (kind ?? "").trim().toLowerCase();
      const targetMotif = (motif ?? "").trim().toLowerCase();
      const targetPlatform = (platform ?? "").trim().toLowerCase();
      const maxItems = limit ?? 20;

      const matches = ctx.getTrends().filter((trend) => {
        if (targetKind && trend.kind.toLowerCase() !== targetKind) return false;
        if (targetMotif && !trend.motifs.some((m) => m.toLowerCase() === targetMotif)) {
          return false;
        }
        if (
          targetCountry &&
          !trend.contents.some((c) => (c.country ?? "").toUpperCase() === targetCountry)
        ) {
          return false;
        }
        if (
          targetPlatform &&
          !trend.contents.some((c) => c.platform.toLowerCase() === targetPlatform)
        ) {
          return false;
        }
        if (!q) return true;
        const haystack = [
          trend.id,
          ...Object.values(trend.names),
          ...Object.values(trend.summary),
          ...trend.aliases,
          ...trend.motifs,
          ...trend.creators.map((c) => c.display),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });

      const results = matches.slice(0, maxItems).map((trend) => {
        const sorted = [...trend.contents].sort((a, b) =>
          a.published.localeCompare(b.published)
        );
        const first = sorted[0];
        return {
          id: trend.id,
          kind: trend.kind,
          name: pickOriginalText(trend.names, trend.name_origin_locale),
          summary: pickLocalizedText(
            trend.summary,
            activeLang,
            ctx.config.default_locale
          ),
          motifs: trend.motifs,
          first_seen: first
            ? {
                published: first.published,
                platform: first.platform,
                country: first.country ?? null,
                certainty: first.certainty,
              }
            : null,
          step_count: trend.contents.length,
        };
      });

      return jsonResult({
        total: matches.length,
        returned: results.length,
        results,
        interpretation: ctx.resolveInterpretation(activeLang),
      });
    }
  );

  server.registerTool(
    "check_url",
    {
      description:
        "Verify whether an HTTPS evidence URL is live/reachable (HEAD/GET probe with redirect & SSRF protection).",
      inputSchema: {
        url: z.string().url().describe("Public HTTP/HTTPS URL to check"),
      },
    },
    async ({ url }) => {
      const result = await probeUrlReachability(url);
      return jsonResult(result);
    }
  );

  server.registerTool(
    "cross_check_candidate",
    {
      description:
        "Check a draft trend or candidate steps against the archive for duplicate URLs, duplicate trend IDs, known creators, shared motifs, or earlier trace dates.",
      inputSchema: {
        trendId: z.string().default("").describe("Proposed kebab-case trend ID"),
        motifs: z.array(z.string()).default([]).describe("Motif tags"),
        creators: z
          .array(
            z.object({
              id: z.string(),
              display: z.string(),
              ref: z.string().optional(),
            })
          )
          .default([]),
        contents: z
          .array(
            z.object({
              id: z.string(),
              platform: z.string(),
              account: z.string(),
              published: z.string(),
              url: z.string(),
            })
          )
          .default([]),
        excludedTrendIds: z.array(z.string()).optional(),
      },
    },
    async ({ trendId, motifs, creators, contents, excludedTrendIds }) => {
      const report = runServerCrossCheck(
        ctx.getTrends(),
        ctx.config,
        { trendId, motifs, creators, contents },
        excludedTrendIds ? new Set(excludedTrendIds) : undefined
      );
      return jsonResult(report);
    }
  );

  server.registerTool(
    "submit_signal",
    {
      description:
        "Submit a lightweight Signal lead (4 fields) into the moderation queue for human/moderator review. Never writes directly to published archive files.",
      inputSchema: {
        mode: z
          .enum(["new_trend", "earlier_trace"])
          .default("new_trend")
          .describe("Whether this points to an undocumented trend or an earlier trace of an existing one"),
        targetTrendId: z
          .string()
          .optional()
          .describe("Existing trend ID if mode is earlier_trace"),
        trendTitle: z
          .string()
          .optional()
          .describe("Short name/label of the trend"),
        evidenceUrl: z
          .string()
          .url()
          .describe("Public HTTPS link to the post, clip, or archive"),
        publishedApprox: z
          .string()
          .optional()
          .describe("Approximate publication date (YYYY, YYYY-MM, or YYYY-MM-DD)"),
        country: z
          .string()
          .optional()
          .describe("Optional ISO 3166-1 alpha-2 country code"),
        note: z
          .string()
          .min(3)
          .describe("Short factual explanation of why this trace matters"),
        locale: z.string().optional().describe("Language code of the note (e.g. en, fr)"),
        agentName: z
          .string()
          .optional()
          .describe("Optional identifier for the proposing AI agent"),
      },
    },
    async (args) => {
      try {
        const result = await ctx.signalService.createSignal({
          ...args,
          origin: "agent",
          agentName: args.agentName?.trim() || "mcp-agent",
        });
        return jsonResult(result);
      } catch (err) {
        if (err instanceof SignalServiceError) {
          return jsonResult(
            {
              error: err.message,
              statusCode: err.statusCode,
              ...(err.details ? { details: err.details } : {}),
            },
            true
          );
        }
        return jsonResult({ error: "Failed to record signal." }, true);
      }
    }
  );

  server.registerTool(
    "propose_record",
    {
      description:
        "Propose one atomic archive change set (in any supported locale) into the moderation queue for human approval. Never writes directly to published archive YAML or accepts a full-record snapshot.",
      inputSchema: {
        mode: z
          .enum(["new", "correction", "earlier_trace"])
          .default("new")
          .describe("Contribution mode"),
        proposal: ArchiveProposalCommandSchema.describe(
          "Atomic operations to apply to one trend; never a full record snapshot."
        ),
        contributorNote: z
          .string()
          .optional()
          .describe("Notes or verification context for moderators"),
        sourceSignalId: z
          .string()
          .optional()
          .describe("Optional SIG-YYYY-XXXX ID if promoting an existing signal"),
        agentName: z
          .string()
          .optional()
          .describe("Optional identifier for the proposing AI agent"),
      },
    },
    async ({
      mode,
      proposal,
      contributorNote,
      sourceSignalId,
      agentName,
    }) => {
      try {
        const result = await ctx.submissionService.createSubmission({
          mode,
          proposal,
          contributorNote,
          sourceSignalId,
          origin: "agent",
          agentName: agentName?.trim() || "mcp-agent",
        });
        return jsonResult(result);
      } catch (err) {
        if (err instanceof SubmissionServiceError) {
          return jsonResult(
            {
              error: err.message,
              statusCode: err.statusCode,
              ...(err.issues ? { issues: err.issues } : {}),
            },
            true
          );
        }
        return jsonResult({ error: "Failed to queue proposal." }, true);
      }
    }
  );
}

export function createFirstSeenMcpServer(ctx: ArchiveMcpContext): McpServer {
  const server = new McpServer({
    name: "first-seen",
    version: ctx.config.schema_version,
  });
  registerFirstSeenTools(server, ctx);
  return server;
}
