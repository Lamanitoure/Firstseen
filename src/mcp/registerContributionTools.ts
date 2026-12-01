import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ArchiveProposalCommandSchema } from "../submissions/proposal";
import { SubmissionServiceError } from "../submissions/service";
import { SignalServiceError } from "../submissions/signalService";
import type { ArchiveMcpContext } from "./archiveContext";
import { jsonResult } from "./result";

/** Registers tools that can create reviewable, unpublished moderation records. */
export function registerContributionTools(
  server: McpServer,
  ctx: ArchiveMcpContext
): void {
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
      } catch (error) {
        if (error instanceof SignalServiceError) {
          return jsonResult(
            {
              error: error.message,
              statusCode: error.statusCode,
              ...(error.details ? { details: error.details } : {}),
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
    async ({ mode, proposal, contributorNote, sourceSignalId, agentName }) => {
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
      } catch (error) {
        if (error instanceof SubmissionServiceError) {
          return jsonResult(
            {
              error: error.message,
              statusCode: error.statusCode,
              ...(error.issues ? { issues: error.issues } : {}),
            },
            true
          );
        }
        return jsonResult({ error: "Failed to queue proposal." }, true);
      }
    }
  );
}
