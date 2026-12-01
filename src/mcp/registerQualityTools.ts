import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { runServerCrossCheck } from "../submissions/crossCheck";
import { probeUrlReachability } from "../submissions/urlProber";
import type { ArchiveMcpContext } from "./archiveContext";
import { jsonResult } from "./result";

/** Registers non-mutating evidence and consistency checks. */
export function registerQualityTools(
  server: McpServer,
  ctx: ArchiveMcpContext
): void {
  server.registerTool(
    "check_url",
    {
      description:
        "Verify whether an HTTPS evidence URL is live/reachable (HEAD/GET probe with redirect & SSRF protection).",
      inputSchema: {
        url: z.string().url().describe("Public HTTP/HTTPS URL to check"),
      },
    },
    async ({ url }) => jsonResult(await probeUrlReachability(url))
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
    async ({ trendId, motifs, creators, contents, excludedTrendIds }) =>
      jsonResult(
        runServerCrossCheck(
          ctx.getTrends(),
          ctx.config,
          { trendId, motifs, creators, contents },
          excludedTrendIds ? new Set(excludedTrendIds) : undefined
        )
      )
  );
}
