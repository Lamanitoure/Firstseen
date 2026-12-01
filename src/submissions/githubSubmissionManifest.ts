import { z } from "zod";
import { ArchiveProposalSchema, type ArchiveProposal } from "./proposal";
import type { SubmissionDiffSummary } from "./types";

const GitHubSubmissionManifestSchema = z.object({
  version: z.literal(1),
  mode: z.enum(["new", "correction", "earlier_trace"]),
  proposal: ArchiveProposalSchema,
});

export type GitHubSubmissionManifest = z.infer<
  typeof GitHubSubmissionManifestSchema
>;

function submissionManifestComment(manifest: GitHubSubmissionManifest): string {
  return `<!-- firstseen-proposal\n${JSON.stringify(manifest)}\n-->`;
}

/** Reads only the machine manifest that First Seen embeds in its own PRs. */
export function parseGitHubSubmissionManifest(
  body: string | null | undefined
): GitHubSubmissionManifest | null {
  const match = (body ?? "").match(
    /<!--\s*firstseen-proposal\s*\n([\s\S]*?)\n\s*-->/i
  );
  if (!match) return null;
  try {
    const parsed = GitHubSubmissionManifestSchema.safeParse(JSON.parse(match[1]));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function buildSubmissionPullRequestBody(input: {
  trackingId: string;
  summary: SubmissionDiffSummary;
  proposal: ArchiveProposal;
}): string {
  const { trackingId, summary, proposal } = input;
  const lines: string[] = [
    `### ${summary.trendTitle} (\`${summary.trendId}\`)`,
    "",
    `- **Tracking ID**: \`${trackingId}\``,
    `- **Type**: \`${summary.mode}\``,
  ];
  if (summary.earliestBefore && summary.earliestAfter) {
    lines.push(
      `- **Earliest trace**: ${summary.earliestBefore} to **${summary.earliestAfter}**${summary.isEarlierTrace ? " (earlier trace found)" : ""}`
    );
  } else if (summary.earliestAfter) {
    lines.push(`- **Earliest trace**: ${summary.earliestAfter}`);
  }
  if (summary.addedSteps.length > 0) {
    lines.push("", "#### Added steps");
    for (const step of summary.addedSteps) {
      lines.push(`- \`${step.id}\` (${step.published}) — ${step.title} (<${step.url}>)`);
    }
  }
  if (summary.modifiedSteps.length > 0) {
    lines.push("", "#### Modified steps");
    for (const step of summary.modifiedSteps) {
      lines.push(`- \`${step.id}\` (${step.published}) — ${step.title}`);
    }
  }
  if (summary.contributorNote) {
    lines.push("", "#### Contributor note", summary.contributorNote);
  }
  lines.push(
    "",
    submissionManifestComment({ version: 1, mode: summary.mode, proposal })
  );
  return lines.join("\n");
}
