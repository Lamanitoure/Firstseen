import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { findOrigin, pathBetween, relatedTrendsAnswer } from "../core/answers";
import { discoverLocales, loadConfig, loadLocale } from "../core/config";
import { loadRawTrendFiles } from "../core/loader";
import { validateTrendsCollection } from "../core/validator";
import { RelateBackend } from "../graph/queries";

function loadArchiveContext() {
  const config = loadConfig();
  const locales = discoverLocales();
  const includeFixtures = process.env.FIRSTSEEN_FIXTURES === "1";
  const rawFiles = loadRawTrendFiles({ includeFixtures });
  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  if (!validated.valid) {
    throw new Error(
      `Invalid trend data: ${validated.issues.map((i) => `${i.code}:${i.message}`).join("; ")}`
    );
  }
  const backend = RelateBackend.fromTrends(validated.trends, config);
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000/";
  return { config, locales, trends: validated.trends, backend, siteUrl };
}

async function main(): Promise<void> {
  const { config, locales, trends, backend, siteUrl } = loadArchiveContext();

  const resolveLang = (raw?: string): string =>
    raw && locales.includes(raw) ? raw : config.default_locale;

  const resolveInterpretation = (lang: string): string => {
    const strings = loadLocale(lang, config.default_locale);
    return strings["policy.interpretation"] ?? config.interpretation;
  };

  const server = new McpServer({
    name: "first-seen",
    version: config.schema_version,
  });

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
      const activeLang = resolveLang(lang);
      const answer = findOrigin(query, trends, backend, config, {
        lang: activeLang,
        siteUrl,
        interpretation: resolveInterpretation(activeLang),
      });
      return {
        content: [{ type: "text", text: JSON.stringify(answer, null, 2) }],
      };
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
      const activeLang = resolveLang(lang);
      const answer = pathBetween(query, country, trends, backend, config, {
        lang: activeLang,
        siteUrl,
        interpretation: resolveInterpretation(activeLang),
      });
      return {
        content: [{ type: "text", text: JSON.stringify(answer, null, 2) }],
      };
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
      const activeLang = resolveLang(lang);
      const answer = relatedTrendsAnswer(trend, trends, backend, config, {
        interpretation: resolveInterpretation(activeLang),
      });
      return {
        content: [{ type: "text", text: JSON.stringify(answer, null, 2) }],
      };
    }
  );

  server.registerTool(
    "graph_hubs",
    {
      description:
        "Rank recurring creators, motifs, platforms, and countries that bridge multiple documented trends inside the Relate openCypher graph.",
      inputSchema: {
        lang: z.string().optional().describe("Locale code (e.g. en, fr)"),
      },
    },
    async ({ lang }) => {
      const activeLang = resolveLang(lang);
      const hubs = backend.crossTrendHubs();
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                interpretation: resolveInterpretation(activeLang),
                hubs,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
