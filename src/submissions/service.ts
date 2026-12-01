import crypto from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { dump as dumpYaml } from "js-yaml";
import { normalizeUrl } from "../core/normalize";
import {
  collectPresentLocales,
  validateDraftSubmission,
  validateTrendObject,
  type ValidationIssue,
} from "../core/validator";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { buildSubmissionDiffSummary } from "./diffSummary";
import {
  applyTrendProposal,
  ArchiveProposalCommandSchema,
  ArchiveProposalSchema,
  ProposalConflictError,
} from "./proposal";
import type { RemoteSubmissionGateway, SubmissionRepository } from "./repositories";
import { calculateTrendRevision } from "./trendRevision";
import type {
  ContributionMode,
  ModerationSubmission,
  SubmissionAuditEvent,
  StoredSubmission,
  SubmissionCreateResult,
  SubmissionOrigin,
  PublicSubmissionStatus,
  UrlCheckResult,
} from "./types";
import {
  createTrackingAccessToken,
  hashTrackingAccessToken,
  matchesTrackingAccessToken,
} from "./trackingAccess";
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

function appendAudit(
  item: StoredSubmission,
  event: SubmissionAuditEvent
): StoredSubmission {
  return { ...item, audit: [...(item.audit ?? []), event] };
}

export class SubmissionService {
  private readonly config: AppConfig;
  private readonly runtime: ArchiveRuntimeController;
  private readonly repository: SubmissionRepository;
  private readonly github: RemoteSubmissionGateway | null;
  private readonly probeFn: (url: string) => Promise<UrlCheckResult>;
  private readonly onSubmissionApproved?: (item: StoredSubmission) => void | Promise<void>;

  constructor(options: {
    config: AppConfig;
    runtime: ArchiveRuntimeController;
    repository?: SubmissionRepository;
    localStore?: SubmissionRepository;
    github: RemoteSubmissionGateway | null;
    probeFn?: (url: string) => Promise<UrlCheckResult>;
    onSubmissionApproved?: (item: StoredSubmission) => void | Promise<void>;
  }) {
    const repo = options.repository ?? options.localStore;
    if (!repo) {
      throw new Error("SubmissionService requires a SubmissionRepository instance.");
    }
    this.config = options.config;
    this.runtime = options.runtime;
    this.repository = repo;
    this.github = options.github;
    this.probeFn = options.probeFn ?? ((u) => probeUrlReachability(u));
    this.onSubmissionApproved = options.onSubmissionApproved;
  }

  getProviderMode(): "github" | "local" {
    return this.github ? "github" : "local";
  }

  async createSubmission(input: {
    mode: ContributionMode;
    proposal: unknown;
    contributorNote?: string;
    urlChecks?: UrlCheckResult[];
    origin?: SubmissionOrigin;
    agentName?: string;
    sourceSignalId?: string;
  }): Promise<SubmissionCreateResult> {
    const command = ArchiveProposalCommandSchema.safeParse(input.proposal);
    if (!command.success) {
      throw new SubmissionServiceError(
        "Submitted proposal has an invalid operation contract.",
        400
      );
    }
    const currentTrends = this.runtime.getTrends();
    const existingForId =
      currentTrends.find((trend) => trend.id === command.data.targetTrendId) ?? null;

    if (input.mode === "new" && existingForId) {
      throw new SubmissionServiceError(
        `Trend ID "${command.data.targetTrendId}" already exists in the archive.`,
        409,
        [
          {
            code: "V04",
            path: "id",
            message: `Duplicate trend id "${command.data.targetTrendId}"`,
            params: { id: command.data.targetTrendId, entity: "trend" },
          },
        ]
      );
    }

    if (
      (input.mode === "correction" || input.mode === "earlier_trace") &&
      !existingForId
    ) {
      throw new SubmissionServiceError(
        `Target trend "${command.data.targetTrendId}" was not found for update.`,
        404
      );
    }

    let candidate: Trend;
    try {
      candidate = applyTrendProposal(existingForId, command.data.operations);
    } catch (err) {
      if (err instanceof ProposalConflictError) {
        throw new SubmissionServiceError(err.message, 409);
      }
      throw err;
    }
    if (candidate.id !== command.data.targetTrendId) {
      throw new SubmissionServiceError(
        "The proposal target must match the trend created or modified by its operations.",
        400
      );
    }
    const validated = validateDraftSubmission(candidate, this.config);
    if (!validated.valid || !validated.trend) {
      throw new SubmissionServiceError(
        "Proposed operations produce a record that fails schema validation.",
        400,
        validated.issues
      );
    }
    candidate = validated.trend;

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

    let trackingId = generateTrackingId();
    while (this.repository.getById(trackingId)) {
      trackingId = generateTrackingId();
    }
    const trackingAccessToken = createTrackingAccessToken();

    const origin: SubmissionOrigin = input.origin ?? "human";
    const presentLocales = collectPresentLocales(candidate);
    const sourceLocale =
      presentLocales.find((loc) => loc !== this.config.default_locale) ??
      presentLocales[0] ??
      this.config.default_locale;
    const summaryLocale = presentLocales.includes(this.config.default_locale)
      ? this.config.default_locale
      : sourceLocale;

    const yaml = dumpYaml(candidate, { lineWidth: 100, noRefs: true });
    const summary = buildSubmissionDiffSummary({
      mode: input.mode,
      candidate,
      existing: existingForId,
      defaultLocale: summaryLocale,
      contributorNote: input.contributorNote,
    });

    let urlChecks = Array.isArray(input.urlChecks) ? input.urlChecks.slice(0, 12) : [];
    if (urlChecks.length === 0) {
      const uniqueUrls = Array.from(
        new Set(candidate.contents.map((c) => c.url))
      ).slice(0, 4);
      urlChecks = await Promise.all(uniqueUrls.map((u) => this.probeFn(u)));
    }

    const atomicProposal = ArchiveProposalSchema.safeParse({
      targetTrendId: candidate.id,
      baseTrendRevision: existingForId ? calculateTrendRevision(existingForId) : null,
      operations: command.data.operations,
    });
    if (!atomicProposal.success) {
      throw new SubmissionServiceError("The proposed operations are invalid.", 400);
    }
    const createdAt = new Date().toISOString();

    const sharedFields = {
      id: trackingId,
      mode: input.mode,
      targetTrendId: candidate.id,
      proposal: atomicProposal.data,
      trendTitle: summary.trendTitle,
      summary,
      urlChecks,
      status: "pending" as const,
      origin,
      ...(input.agentName?.trim() ? { agentName: input.agentName.trim() } : {}),
      sourceLocale,
      missingPivotLocales: validated.missingPivotLocales,
      ...(input.sourceSignalId?.trim()
        ? { sourceSignalId: input.sourceSignalId.trim() }
        : {}),
      accessTokenHash: hashTrackingAccessToken(trackingAccessToken),
      createdAt,
      audit: [
        {
          type: "submitted" as const,
          at: createdAt,
          actor: origin === "agent" ? ("agent" as const) : ("contributor" as const),
          proposal: atomicProposal.data,
        },
      ],
    };

    if (this.github) {
      const pr = await this.github.createPullRequest({
        trackingId,
        trendId: candidate.id,
        yaml,
        summary,
        proposal: atomicProposal.data,
      });

      const record: StoredSubmission = {
        ...sharedFields,
        provider: "github",
        prNumber: pr.prNumber,
        prUrl: pr.prUrl,
        branchName: pr.branchName,
      };
      this.repository.save(record);

      return {
        trackingId,
        provider: "github",
        status: "pending",
        origin,
        missingPivotLocales: validated.missingPivotLocales,
        trackingAccessToken,
        summary,
      };
    }

    const record: StoredSubmission = {
      ...sharedFields,
      provider: "local",
    };
    this.repository.save(record);

    return {
      trackingId,
      provider: "local",
      status: "pending",
      origin,
      missingPivotLocales: validated.missingPivotLocales,
      trackingAccessToken,
      summary,
    };
  }

  getPublicStatus(id: string, accessToken: string): PublicSubmissionStatus {
    const submission = this.repository.getById(id);
    if (!submission || !matchesTrackingAccessToken(accessToken, submission.accessTokenHash)) {
      throw new SubmissionServiceError("Submission not found", 404);
    }
    return {
      trackingId: submission.id,
      status: submission.status,
      createdAt: submission.createdAt,
      ...(submission.status === "approved"
        ? { approvedTrendId: submission.targetTrendId }
        : {}),
    };
  }

  private materializeModerationItem(item: StoredSubmission): ModerationSubmission {
    const currentTrend =
      this.runtime.getTrends().find((trend) => trend.id === item.targetTrendId) ?? null;
    if (!item.proposal) {
      return {
        ...item,
        preview: item.legacyCandidate ?? null,
        previewYaml: null,
        previewError: "Legacy snapshot proposal: resubmission required.",
      };
    }
    try {
      const preview = applyTrendProposal(currentTrend, item.proposal.operations);
      return {
        ...item,
        preview,
        previewYaml: dumpYaml(preview, { lineWidth: 100, noRefs: true }),
      };
    } catch (err) {
      return {
        ...item,
        preview: null,
        previewYaml: null,
        previewError:
          err instanceof ProposalConflictError
            ? err.message
            : "The proposal preview is unavailable.",
      };
    }
  }

  async listModerationItems(): Promise<ModerationSubmission[]> {
    const localItems = this.repository.list();
    if (!this.github) {
      return localItems.map((item) => this.materializeModerationItem(item));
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
      return merged
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((item) => this.materializeModerationItem(item));
    } catch {
      return localItems.map((item) => this.materializeModerationItem(item));
    }
  }

  async approveSubmission(
    id: string,
    reviewNote?: string,
    editedProposal?: unknown
  ): Promise<StoredSubmission> {
    let item = this.repository.getById(id);
    let remoteOnly = false;
    if (!item && id.startsWith("gh-") && this.github) {
      const prNumber = Number.parseInt(id.slice(3), 10);
      if (!Number.isFinite(prNumber)) {
        throw new SubmissionServiceError("Invalid GitHub PR identifier", 400);
      }
      const list = await this.listModerationItems();
      const found = list.find((entry) => entry.id === id);
      if (found) {
        item = found;
        remoteOnly = true;
      } else {
        throw new SubmissionServiceError("Submission not found", 404);
      }
    }
    if (!item) {
      throw new SubmissionServiceError("Submission not found", 404);
    }
    if (item.status !== "pending") {
      throw new SubmissionServiceError("Submission already reviewed", 409);
    }

    const currentTrend =
      this.runtime.getTrends().find((trend) => trend.id === item.targetTrendId) ?? null;
    if (!item.proposal) {
      throw new SubmissionServiceError(
        "This legacy snapshot proposal must be resubmitted as an atomic change set.",
        409
      );
    }
    let operations = item.proposal.operations;
    if (editedProposal !== undefined) {
      if (item.provider === "github") {
        throw new SubmissionServiceError(
          "A GitHub-backed proposal cannot be modified locally. Update its pull request and resubmit for review.",
          409
        );
      }
      const command = ArchiveProposalCommandSchema.safeParse(editedProposal);
      if (!command.success || command.data.targetTrendId !== item.targetTrendId) {
        throw new SubmissionServiceError(
          "The moderation change set has an invalid target or operation contract.",
          400
        );
      }
      operations = command.data.operations;
    }
    let publishTrend: Trend;
    try {
      publishTrend = applyTrendProposal(currentTrend, operations);
    } catch (err) {
      if (err instanceof ProposalConflictError) {
        throw new SubmissionServiceError(
          `${err.message} No changes were published.`,
          409
        );
      }
      throw err;
    }
    const publishValidation = validateTrendObject(publishTrend, this.config, undefined, {
      requirePivotLocale: true,
    });
    if (!publishValidation.valid || !publishValidation.trend) {
      throw new SubmissionServiceError(
        "The proposed operations produce an invalid archive record.",
        400,
        publishValidation.issues
      );
    }
    publishTrend = publishValidation.trend;
    const publishYaml = dumpYaml(publishTrend, { lineWidth: 100, noRefs: true });

    if (editedProposal !== undefined) {
      const refreshedSummary = buildSubmissionDiffSummary({
        mode: item.mode,
        candidate: publishTrend,
        existing: currentTrend,
        defaultLocale: this.config.default_locale,
        contributorNote: item.summary.contributorNote,
      });
      this.repository.save(appendAudit({
        ...item,
        proposal: {
          targetTrendId: item.targetTrendId,
          baseTrendRevision: currentTrend ? calculateTrendRevision(currentTrend) : null,
          operations,
        },
        trendTitle: refreshedSummary.trendTitle,
        summary: refreshedSummary,
        missingPivotLocales: [],
      }, {
        type: "proposal_amended",
        at: new Date().toISOString(),
        actor: "moderator",
        proposal: {
          targetTrendId: item.targetTrendId,
          baseTrendRevision: currentTrend ? calculateTrendRevision(currentTrend) : null,
          operations,
        },
      }));
    }

    if (item.provider === "github" && item.prNumber && this.github) {
      const remoteSnapshot = await this.github.readPullRequestTrend(
        item.prNumber,
        publishTrend.id
      );
      if (!isDeepStrictEqual(remoteSnapshot.trend, publishTrend)) {
        throw new SubmissionServiceError(
          "The pull request YAML no longer matches its atomic proposal. No changes were published.",
          409
        );
      }
      await this.github.mergePullRequest(item.prNumber, remoteSnapshot.headSha);
      if (remoteOnly) {
        const reviewedAt = new Date().toISOString();
        return appendAudit(
          {
            ...item,
            status: "approved",
            reviewedAt,
            ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}),
          },
          {
            type: "approved",
            at: reviewedAt,
            actor: "moderator",
            ...(reviewNote?.trim() ? { note: reviewNote.trim() } : {}),
          }
        );
      }
      const updated = this.updateStatusWithAudit(item.id, "approved", reviewNote);
      if (updated) await this.onSubmissionApproved?.(updated);
      return updated!;
    }

    this.repository.writeApprovedTrendYaml(publishTrend.id, publishYaml);
    this.runtime.reloadArchive();
    const updated = this.updateStatusWithAudit(item.id, "approved", reviewNote);
    if (updated) await this.onSubmissionApproved?.(updated);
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

    const item = this.repository.getById(id);
    if (!item) {
      throw new SubmissionServiceError("Submission not found", 404);
    }
    if (item.status !== "pending") {
      throw new SubmissionServiceError("Submission already reviewed", 409);
    }

    if (item.provider === "github" && item.prNumber && this.github) {
      await this.github.closePullRequest(item.prNumber);
    }

    const updated = this.updateStatusWithAudit(item.id, "rejected", reviewNote);
    return updated!;
  }

  private updateStatusWithAudit(
    id: string,
    status: "approved" | "rejected",
    reviewNote?: string
  ): StoredSubmission | null {
    const updated = this.repository.updateStatus(id, status, reviewNote);
    if (!updated) return null;
    const audited = appendAudit(updated, {
      type: status,
      at: updated.reviewedAt ?? new Date().toISOString(),
      actor: "moderator",
      ...(reviewNote?.trim() ? { note: reviewNote.trim() } : {}),
    });
    return this.repository.save(audited);
  }
}
