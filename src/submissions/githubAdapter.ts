import { ID_REGEX } from "../schema/trend.schema";
import type { StoredSubmission, SubmissionDiffSummary } from "./types";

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

function buildPrBodyMarkdown(
  trackingId: string,
  summary: SubmissionDiffSummary
): string {
  const lines: string[] = [
    `### ${summary.trendTitle} (\`${summary.trendId}\`)`,
    "",
    `- **Tracking ID**: \`${trackingId}\``,
    `- **Type**: \`${summary.mode}\``,
  ];
  if (summary.earliestBefore && summary.earliestAfter) {
    lines.push(
      `- **Earliest trace**: ${summary.earliestBefore} → **${summary.earliestAfter}**${summary.isEarlierTrace ? " (earlier trace found)" : ""}`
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
  return lines.join("\n");
}

export class GitHubSubmissionAdapter {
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
          body: buildPrBodyMarkdown(input.trackingId, input.summary),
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
      return {
        id: `gh-${pr.number}`,
        mode: pr.title.includes("Earlier trace")
          ? "earlier_trace"
          : pr.title.includes("Correction")
            ? "correction"
            : "new",
        targetTrendId: trendId,
        trendTitle: pr.title.replace(/^\[[^\]]+\]\s*/, "").replace(/\s*\(FS-[^)]+\)$/, ""),
        yaml: "",
        candidate: {
          id: trendId,
          kind: "format",
          names: { en: pr.title },
          aliases: [],
          motifs: [],
          summary: { en: pr.body ?? "" },
          creators: [],
          contents: [],
          claims: [],
        },
        summary: {
          mode: pr.title.includes("Earlier trace")
            ? "earlier_trace"
            : pr.title.includes("Correction")
              ? "correction"
              : "new",
          trendId,
          trendTitle: pr.title,
          addedSteps: [],
          modifiedSteps: [],
          removedSteps: [],
          earliestBefore: null,
          earliestAfter: null,
          isEarlierTrace: pr.title.includes("Earlier trace"),
          changedFields: ["github_pr"],
          contributorNote: pr.body ?? undefined,
        },
        urlChecks: [],
        status: "pending",
        provider: "github",
        prNumber: pr.number,
        prUrl: pr.html_url,
        branchName: pr.head.ref,
        createdAt: pr.created_at,
      };
    });
  }

  async mergePullRequest(prNumber: number): Promise<void> {
    await this.request(
      `/repos/${this.cfg.owner}/${this.cfg.repo}/pulls/${prNumber}/merge`,
      {
        method: "PUT",
        body: JSON.stringify({ merge_method: "squash" }),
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
}
