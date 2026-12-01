import { ID_REGEX } from "../schema/trend.schema";
import { load as loadYaml } from "js-yaml";
import { z } from "zod";
import { ArchiveProposalSchema, type ArchiveProposal } from "./proposal";
import { TrendSchema } from "../schema/trend.schema";
import type {
  PullRequestTrendSnapshot,
  RemoteSignalGateway,
  RemoteSubmissionGateway,
} from "./repositories";
import type {
  ContributionMode,
  SignalRecord,
  StoredSubmission,
  SubmissionDiffSummary,
} from "./types";

export interface GitHubRepoConfig {
  token: string;
  owner: string;
  repo: string;
  baseBranch?: string;
}

export function resolveGitHubConfig(options: {
  token?: string;
  repoSlug?: string;
  repoUrl?: string;
  baseBranch?: string;
}): GitHubRepoConfig | null {
  const token = (options.token ?? "").trim();
  if (!token) return null;

  const slug = (options.repoSlug ?? "").trim();
  if (slug && slug.includes("/")) {
    const [owner, repo] = slug.split("/").map((s) => s.trim());
    if (owner && repo) {
      return { token, owner, repo, baseBranch: options.baseBranch?.trim() || undefined };
    }
  }

  const rawUrl = (options.repoUrl ?? "").trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parsed.hostname.includes("github.com") && parts.length >= 2) {
        return {
          token,
          owner: parts[0],
          repo: parts[1].replace(/\.git$/, ""),
          baseBranch: options.baseBranch?.trim() || undefined,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}

const GitHubSubmissionManifestSchema = z.object({
  version: z.literal(1),
  mode: z.enum(["new", "correction", "earlier_trace"]),
  proposal: ArchiveProposalSchema,
});

type GitHubSubmissionManifest = z.infer<typeof GitHubSubmissionManifestSchema>;

function submissionManifestComment(manifest: GitHubSubmissionManifest): string {
  return `<!-- firstseen-proposal\n${JSON.stringify(manifest)}\n-->`;
}

/** Reads only the machine manifest that First Seen embeds in its own PRs. */
export function parseGitHubSubmissionManifest(
  body: string | null | undefined
): GitHubSubmissionManifest | null {
  const match = (body ?? "").match(/<!--\s*firstseen-proposal\s*\n([\s\S]*?)\n\s*-->/i);
  if (!match) return null;
  try {
    const parsed = GitHubSubmissionManifestSchema.safeParse(JSON.parse(match[1]));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function buildPrBodyMarkdown(input: {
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
    for (const s of summary.addedSteps) {
      lines.push(`- \`${s.id}\` (${s.published}) — ${s.title} (<${s.url}>)`);
    }
  }
  if (summary.modifiedSteps.length > 0) {
    lines.push("", "#### Modified steps");
    for (const s of summary.modifiedSteps) {
      lines.push(`- \`${s.id}\` (${s.published}) — ${s.title}`);
    }
  }
  if (summary.contributorNote) {
    lines.push("", "#### Contributor note", summary.contributorNote);
  }
  lines.push(
    "",
    submissionManifestComment({
      version: 1,
      mode: summary.mode,
      proposal,
    })
  );
  return lines.join("\n");
}

function buildSignalIssueBodyMarkdown(signal: SignalRecord): string {
  const lines: string[] = [
    `### Express Signal: ${signal.trendTitle}`,
    "",
    `- **Tracking ID**: \`${signal.id}\``,
    `- **Mode**: \`${signal.mode}\``,
    `- **Origin**: \`${signal.origin}\`${signal.agentName ? ` (${signal.agentName})` : ""}`,
    `- **Locale**: \`${signal.locale}\``,
    `- **Evidence URL**: <${signal.evidenceUrl}>`,
    `- **Platform**: \`${signal.platform}\``,
  ];
  if (signal.targetTrendId) {
    lines.push(`- **Target trend**: \`${signal.targetTrendId}\``);
  }
  if (signal.publishedApprox) {
    lines.push(`- **Approximate date**: \`${signal.publishedApprox}\``);
  }
  if (signal.country) {
    lines.push(`- **Country**: \`${signal.country}\``);
  }
  if (signal.matchedTrendIds.length > 0) {
    lines.push(`- **Archive matches**: ${signal.matchedTrendIds.map((id) => `\`${id}\``).join(", ")}`);
  }
  lines.push("", "#### Note", signal.note);
  return lines.join("\n");
}

export class GitHubSubmissionAdapter
  implements RemoteSubmissionGateway, RemoteSignalGateway
{
  private readonly cfg: GitHubRepoConfig;
  private readonly fetchFn: typeof fetch;

  constructor(cfg: GitHubRepoConfig, fetchFn: typeof fetch = fetch) {
    this.cfg = cfg;
    this.fetchFn = fetchFn;
  }

  private async request<T>(
    apiPath: string,
    init?: RequestInit
  ): Promise<T> {
    const res = await this.fetchFn(`https://api.github.com${apiPath}`, {
      ...init,
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${this.cfg.token}`,
        "x-github-api-version": "2022-11-28",
        "user-agent": "FirstSeen-Bot/1.0",
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`GitHub API error (${res.status}): ${text.slice(0, 240)}`);
    }
    return (await res.json()) as T;
  }

  private async getBaseBranch(): Promise<{ branch: string; sha: string }> {
    const repoMeta = await this.request<{ default_branch: string }>(
      `/repos/${this.cfg.owner}/${this.cfg.repo}`
    );
    const branch = this.cfg.baseBranch || repoMeta.default_branch || "main";
    const ref = await this.request<{ object: { sha: string } }>(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/git/ref/heads/${encodeURIComponent(branch)}`
    );
    return { branch, sha: ref.object.sha };
  }

  async createPullRequest(input: {
    trackingId: string;
    trendId: string;
    yaml: string;
    summary: SubmissionDiffSummary;
    proposal: ArchiveProposal;
  }): Promise<{ prNumber: number; prUrl: string; branchName: string }> {
    if (!ID_REGEX.test(input.trendId)) {
      throw new Error("Invalid trend ID");
    }
    const { branch: baseBranch, sha: baseSha } = await this.getBaseBranch();
    const branchName = `submission/${input.trackingId.toLowerCase()}-${input.trendId}`;
    const filePath = `data/trends/${input.trendId}.yaml`;

    await this.request(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/git/refs`,
      {
        method: "POST",
        body: JSON.stringify({
          ref: `refs/heads/${branchName}`,
          sha: baseSha,
        }),
      }
    );

    let existingSha: string | undefined;
    try {
      const existingFile = await this.request<{ sha: string }>(
        `/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${filePath}?ref=${encodeURIComponent(baseBranch)}`
      );
      existingSha = existingFile.sha;
    } catch {
      existingSha = undefined;
    }

    const commitAction =
      input.summary.mode === "new" ? "Add" : input.summary.mode === "earlier_trace" ? "Earlier trace for" : "Update";

    await this.request(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${filePath}`,
      {
        method: "PUT",
        body: JSON.stringify({
          message: `${commitAction} ${input.trendId} (${input.trackingId})`,
          content: Buffer.from(input.yaml, "utf-8").toString("base64"),
          branch: branchName,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      }
    );

    const prTitle =
      input.summary.mode === "earlier_trace"
        ? `[Earlier trace] ${input.summary.trendTitle} (${input.trackingId})`
        : input.summary.mode === "correction"
          ? `[Correction] ${input.summary.trendTitle} (${input.trackingId})`
          : `[New trend] ${input.summary.trendTitle} (${input.trackingId})`;

    const pr = await this.request<{ number: number; html_url: string }>(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/pulls`,
      {
        method: "POST",
        body: JSON.stringify({
          title: prTitle,
          head: branchName,
          base: baseBranch,
          body: buildPrBodyMarkdown(input),
        }),
      }
    );

    return {
      prNumber: pr.number,
      prUrl: pr.html_url,
      branchName,
    };
  }

  async listOpenSubmissionPrs(): Promise<StoredSubmission[]> {
    const pulls = await this.request<
      Array<{
        number: number;
        title: string;
        html_url: string;
        created_at: string;
        body: string | null;
        head: { ref: string };
      }>
    >(`/repos/${this.cfg.owner}/${this.cfg.repo}/pulls?state=open&per_page=30`);

    const submissionPrs = pulls.filter((pr) =>
      pr.head.ref.startsWith("submission/")
    );

    return submissionPrs.map((pr) => {
      const match = pr.head.ref.match(/^submission\/(fs-[^/]+)-([a-z0-9-]+)$/i);
      const trackingId = match ? match[1].toUpperCase() : `PR-${pr.number}`;
      const trendId = match ? match[2] : `pr-${pr.number}`;
      const manifest = parseGitHubSubmissionManifest(pr.body);
      const mode: ContributionMode = manifest?.mode ??
        (pr.title.includes("Earlier trace")
          ? "earlier_trace"
          : pr.title.includes("Correction")
            ? "correction"
            : "new");
      return {
        id: `gh-${pr.number}`,
        mode,
        targetTrendId: manifest?.proposal.targetTrendId ?? trendId,
        trendTitle: pr.title.replace(/^\[[^\]]+\]\s*/, "").replace(/\s*\(FS-[^)]+\)$/, ""),
        summary: {
          mode,
          trendId: manifest?.proposal.targetTrendId ?? trendId,
          trendTitle: pr.title,
          addedSteps: [],
          modifiedSteps: [],
          removedSteps: [],
          earliestBefore: null,
          earliestAfter: null,
          isEarlierTrace: mode === "earlier_trace",
          changedFields: ["github_pr"],
          contributorNote: pr.body ?? undefined,
        },
        urlChecks: [],
        status: "pending",
        provider: "github",
        ...(manifest
          ? {
              proposal: manifest.proposal,
              audit: [
                {
                  type: "submitted" as const,
                  at: pr.created_at,
                  actor: "contributor" as const,
                  proposal: manifest.proposal,
                },
              ],
            }
          : {}),
        prNumber: pr.number,
        prUrl: pr.html_url,
        branchName: pr.head.ref,
        createdAt: pr.created_at,
      };
    });
  }

  async readPullRequestTrend(
    prNumber: number,
    trendId: string
  ): Promise<PullRequestTrendSnapshot> {
    if (!Number.isSafeInteger(prNumber) || prNumber < 1 || !ID_REGEX.test(trendId)) {
      throw new Error("Invalid pull request or trend identifier");
    }
    const pull = await this.request<{ head: { sha: string } }>(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/pulls/${prNumber}`
    );
    const expectedPath = `data/trends/${trendId}.yaml`;
    const changedFiles = await this.request<Array<{ filename: string; status: string }>>(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/pulls/${prNumber}/files?per_page=100`
    );
    if (
      changedFiles.length !== 1 ||
      changedFiles[0]?.filename !== expectedPath ||
      changedFiles[0]?.status === "removed"
    ) {
      throw new Error(
        `Submission pull request must change only ${expectedPath}`
      );
    }
    const file = await this.request<{ content: string; encoding: string }>(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${expectedPath}?ref=${encodeURIComponent(pull.head.sha)}`
    );
    if (file.encoding !== "base64") {
      throw new Error("GitHub did not return the proposed trend as base64 content");
    }
    const raw = Buffer.from(file.content.replace(/\s/g, ""), "base64").toString("utf-8");
    const parsedYaml: unknown = loadYaml(raw);
    const parsedTrend = TrendSchema.safeParse(parsedYaml);
    if (!parsedTrend.success) {
      throw new Error("The pull request trend YAML does not satisfy the archive schema");
    }
    return { trend: parsedTrend.data, headSha: pull.head.sha };
  }

  async mergePullRequest(prNumber: number, expectedHeadSha?: string): Promise<void> {
    await this.request(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/pulls/${prNumber}/merge`,
      {
        method: "PUT",
        body: JSON.stringify({
          merge_method: "squash",
          ...(expectedHeadSha ? { sha: expectedHeadSha } : {}),
        }),
      }
    );
  }

  async closePullRequest(prNumber: number): Promise<void> {
    await this.request(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/pulls/${prNumber}`,
      {
        method: "PATCH",
        body: JSON.stringify({ state: "closed" }),
      }
    );
  }

  async createSignalIssue(signal: SignalRecord): Promise<{
    issueNumber: number;
    issueUrl: string;
  }> {
    const titlePrefix =
      signal.mode === "earlier_trace" ? "[Signal · Earlier trace]" : "[Signal · New]";
    const issue = await this.request<{ number: number; html_url: string }>(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/issues`,
      {
        method: "POST",
        body: JSON.stringify({
          title: `${titlePrefix} ${signal.trendTitle} (${signal.id})`,
          body: buildSignalIssueBodyMarkdown(signal),
          labels: ["signal"],
        }),
      }
    );
    return { issueNumber: issue.number, issueUrl: issue.html_url };
  }

  async listOpenSignalIssues(): Promise<SignalRecord[]> {
    const issues = await this.request<
      Array<{
        number: number;
        title: string;
        html_url: string;
        created_at: string;
        body: string | null;
        pull_request?: unknown;
      }>
    >(`/repos/${this.cfg.owner}/${this.cfg.repo}/issues?state=open&labels=signal&per_page=30`);

    return issues
      .filter((issue) => !issue.pull_request)
      .map((issue) => {
        const body = issue.body ?? "";
        const urlMatch = body.match(/Evidence URL\*\*:\s*<([^>]+)>/);
        const trackingMatch = issue.title.match(/\((SIG-[^)]+)\)$/);
        return {
          id: trackingMatch?.[1] ?? `GH-SIG-${issue.number}`,
          mode: issue.title.includes("Earlier trace") ? "earlier_trace" : "new_trend",
          trendTitle: issue.title
            .replace(/^\[Signal[^\]]*\]\s*/, "")
            .replace(/\s*\(SIG-[^)]+\)$/, ""),
          evidenceUrl: urlMatch?.[1] ?? "https://example.com",
          canonicalUrl: null,
          platform: "web",
          note: body.split("#### Note\n")[1]?.trim() ?? body.slice(0, 300),
          locale: "en",
          origin: body.includes("Origin**: `agent`") ? "agent" : "human",
          urlCheck: {
            url: urlMatch?.[1] ?? "",
            ok: false,
            statusCategory: "invalid",
            statusCode: null,
            checkedAt: issue.created_at,
          },
          matchedTrendIds: [],
          status: "pending",
          provider: "github",
          issueNumber: issue.number,
          issueUrl: issue.html_url,
          createdAt: issue.created_at,
        };
      });
  }

  async closeSignalIssue(issueNumber: number, comment?: string): Promise<void> {
    if (comment?.trim()) {
      await this.request(
        `/repos/${this.cfg.owner}/${this.cfg.repo}/issues/${issueNumber}/comments`,
        {
          method: "POST",
          body: JSON.stringify({ body: comment.trim() }),
        }
      );
    }
    await this.request(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/issues/${issueNumber}`,
      {
        method: "PATCH",
        body: JSON.stringify({ state: "closed" }),
      }
    );
  }
}
