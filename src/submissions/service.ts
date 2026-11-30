import crypto from "node:crypto";
import { dump as dumpYaml } from "js-yaml";
import { normalizeUrl } from "../core/normalize";
import { validateTrendObject, type ValidationIssue } from "../core/validator";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { buildSubmissionDiffSummary } from "./diffSummary";
import { GitHubSubmissionAdapter } from "./githubAdapter";
import { LocalSubmissionStore } from "./localStore";
import type {
  ContributionMode,
  StoredSubmission,
  SubmissionCreateResult,
  UrlCheckResult,
} from "./types";
import { probeUrlReachability } from "./urlProber";

export interface ArchiveRuntimeController {
  getTrends: () => Trend[];
  reloadArchive: () => void;
}

export class SubmissionServiceError extends Error {
  readonly statusCode: number;
  readonly issues?: ValidationIssue[];

  constructor(message: string, statusCode: number, issues?: ValidationIssue[]) {
    super(message);
    this.statusCode = statusCode;
    this.issues = issues;
  }
}

function generateTrackingId(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `FS-${year}-${suffix}`;
}

export class SubmissionService {
  private readonly config: AppConfig;
  private readonly runtime: ArchiveRuntimeController;
  private readonly localStore: LocalSubmissionStore;
  private readonly github: GitHubSubmissionAdapter | null;
  private readonly probeFn: (url: string) => Promise<UrlCheckResult>;

  constructor(options: {
    config: AppConfig;
    runtime: ArchiveRuntimeController;
    localStore: LocalSubmissionStore;
    github: GitHubSubmissionAdapter | null;
    probeFn?: (url: string) => Promise<UrlCheckResult>;
  }) {
    this.config = options.config;
    this.runtime = options.runtime;
    this.localStore = options.localStore;
    this.github = options.github;
    this.probeFn = options.probeFn ?? ((u) => probeUrlReachability(u));
  }

  getProviderMode(): "github" | "local" {
    return this.github ? "github" : "local";
  }

  async createSubmission(input: {
    mode: ContributionMode;
    targetTrendId?: string;
    candidate: unknown;
    contributorNote?: string;
    urlChecks?: UrlCheckResult[];
  }): Promise<SubmissionCreateResult> {
    const validated = validateTrendObject(input.candidate, this.config);
    if (!validated.valid || !validated.trend) {
      throw new SubmissionServiceError(
        "Submitted record failed schema validation.",
        400,
        validated.issues
      );
    }

    const candidate = validated.trend;
    const currentTrends = this.runtime.getTrends();
    const existingForId = currentTrends.find((t) => t.id === candidate.id) ?? null;

    if (input.mode === "new" && existingForId) {
      throw new SubmissionServiceError(
        `Trend ID "${candidate.id}" already exists in the archive.`,
        409,
        [
          {
            code: "V04",
            path: "id",
            message: `Duplicate trend id "${candidate.id}"`,
            params: { id: candidate.id, entity: "trend" },
          },
        ]
      );
    }

    if (
      (input.mode === "correction" || input.mode === "earlier_trace") &&
      input.targetTrendId &&
      input.targetTrendId !== candidate.id
    ) {
      throw new SubmissionServiceError(
        `Target trend "${input.targetTrendId}" does not match record ID "${candidate.id}".`,
        400
      );
    }

    if (
      (input.mode === "correction" || input.mode === "earlier_trace") &&
      !existingForId
    ) {
      throw new SubmissionServiceError(
        `Target trend "${candidate.id}" was not found for update.`,
        404
      );
    }

    // Cross-trend canonical URL check (V18)
    const crossIssues: ValidationIssue[] = [];
    const existingUrls = new Map<string, string>();
    for (const trend of currentTrends) {
      if (trend.id === candidate.id) continue;
      for (const content of trend.contents) {
        const canonical = normalizeUrl(content.url, this.config.platforms);
        if (canonical) existingUrls.set(canonical, trend.id);
      }
    }
    for (const content of candidate.contents) {
      const canonical = normalizeUrl(content.url, this.config.platforms);
      if (canonical && existingUrls.has(canonical)) {
        const ownerTrendId = existingUrls.get(canonical)!;
        crossIssues.push({
          code: "V18",
          path: `contents.${content.id}.url`,
          message: `Canonical URL "${canonical}" already belongs to trend "${ownerTrendId}"`,
          params: { url: canonical, trendId: ownerTrendId },
        });
      }
    }
    if (crossIssues.length > 0) {
      throw new SubmissionServiceError(
        "Submitted URL already belongs to another documented trend.",
        409,
        crossIssues
      );
    }

    // Ensure unique tracking ID
    let trackingId = generateTrackingId();
    while (this.localStore.getById(trackingId)) {
      trackingId = generateTrackingId();
    }

    const yaml = dumpYaml(candidate, { lineWidth: 100, noRefs: true });
    const summary = buildSubmissionDiffSummary({
      mode: input.mode,
      candidate,
      existing: existingForId,
      defaultLocale: this.config.default_locale,
      contributorNote: input.contributorNote,
    });

    // Run lightweight URL check snapshot on new/changed step URLs if caller did not supply them
    let urlChecks = Array.isArray(input.urlChecks) ? input.urlChecks.slice(0, 12) : [];
    if (urlChecks.length === 0) {
      const uniqueUrls = Array.from(
        new Set(candidate.contents.map((c) => c.url))
      ).slice(0, 4);
      urlChecks = await Promise.all(uniqueUrls.map((u) => this.probeFn(u)));
    }

    if (this.github) {
      const pr = await this.github.createPullRequest({
        trackingId,
        trendId: candidate.id,
        yaml,
        summary,
      });

      const record: StoredSubmission = {
        id: trackingId,
        mode: input.mode,
        targetTrendId: candidate.id,
        trendTitle: summary.trendTitle,
        yaml,
        candidate,
        summary,
        urlChecks,
        status: "pending",
        provider: "github",
        prNumber: pr.prNumber,
        prUrl: pr.prUrl,
        branchName: pr.branchName,
        createdAt: new Date().toISOString(),
      };
      this.localStore.save(record);

      return {
        trackingId,
        provider: "github",
        status: "pending",
        prNumber: pr.prNumber,
        prUrl: pr.prUrl,
        summary,
      };
    }

    const record: StoredSubmission = {
      id: trackingId,
      mode: input.mode,
      targetTrendId: candidate.id,
      trendTitle: summary.trendTitle,
      yaml,
      candidate,
      summary,
      urlChecks,
      status: "pending",
      provider: "local",
      createdAt: new Date().toISOString(),
    };
    this.localStore.save(record);

    return {
      trackingId,
      provider: "local",
      status: "pending",
      summary,
    };
  }

  async listModerationItems(): Promise<StoredSubmission[]> {
    const localItems = this.localStore.list();
    if (!this.github) {
      return localItems;
    }

    try {
      const openPrs = await this.github.listOpenSubmissionPrs();
      const knownPrNumbers = new Set(
        localItems
          .map((item) => item.prNumber)
          .filter((n): n is number => typeof n === "number")
      );
      const merged = [...localItems];
      for (const prItem of openPrs) {
        if (prItem.prNumber && !knownPrNumbers.has(prItem.prNumber)) {
          merged.push(prItem);
        }
      }
      return merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return localItems;
    }
  }

  async approveSubmission(
    id: string,
    reviewNote?: string
  ): Promise<StoredSubmission> {
    if (id.startsWith("gh-") && this.github) {
      const prNumber = Number.parseInt(id.slice(3), 10);
      if (!Number.isFinite(prNumber)) {
        throw new SubmissionServiceError("Invalid GitHub PR identifier", 400);
      }
      await this.github.mergePullRequest(prNumber);
      const list = await this.listModerationItems();
      const found = list.find((item) => item.id === id);
      if (found) {
        return {
          ...found,
          status: "approved",
          reviewedAt: new Date().toISOString(),
          ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}),
        };
      }
      throw new SubmissionServiceError("PR merged", 200);
    }

    const item = this.localStore.getById(id);
    if (!item) {
      throw new SubmissionServiceError("Submission not found", 404);
    }
    if (item.status !== "pending") {
      throw new SubmissionServiceError("Submission already reviewed", 409);
    }

    if (item.provider === "github" && item.prNumber && this.github) {
      await this.github.mergePullRequest(item.prNumber);
      const updated = this.localStore.updateStatus(id, "approved", reviewNote);
      return updated!;
    }

    // Re-validate before writing to archive
    const validated = validateTrendObject(item.candidate, this.config);
    if (!validated.valid || !validated.trend) {
      throw new SubmissionServiceError(
        "Submission no longer validates against archive schema",
        400,
        validated.issues
      );
    }

    this.localStore.writeApprovedTrendYaml(validated.trend.id, item.yaml);
    this.runtime.reloadArchive();
    const updated = this.localStore.updateStatus(id, "approved", reviewNote);
    return updated!;
  }

  async rejectSubmission(
    id: string,
    reviewNote?: string
  ): Promise<StoredSubmission> {
    if (id.startsWith("gh-") && this.github) {
      const prNumber = Number.parseInt(id.slice(3), 10);
      if (!Number.isFinite(prNumber)) {
        throw new SubmissionServiceError("Invalid GitHub PR identifier", 400);
      }
      await this.github.closePullRequest(prNumber);
      const list = await this.listModerationItems();
      const found = list.find((item) => item.id === id);
      if (found) {
        return {
          ...found,
          status: "rejected",
          reviewedAt: new Date().toISOString(),
          ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}),
        };
      }
      throw new SubmissionServiceError("PR closed", 200);
    }

    const item = this.localStore.getById(id);
    if (!item) {
      throw new SubmissionServiceError("Submission not found", 404);
    }
    if (item.status !== "pending") {
      throw new SubmissionServiceError("Submission already reviewed", 409);
    }

    if (item.provider === "github" && item.prNumber && this.github) {
      await this.github.closePullRequest(item.prNumber);
    }

    const updated = this.localStore.updateStatus(id, "rejected", reviewNote);
    return updated!;
  }
}
