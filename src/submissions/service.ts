import crypto from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { dump as dumpYaml } from "js-yaml";
import { validateTrendObject } from "../core/validator";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { buildSubmissionDiffSummary } from "./diffSummary";
import { SubmissionServiceError } from "./errors";
import {
  applyTrendProposal,
  ArchiveProposalCommandSchema,
  ProposalConflictError,
} from "./proposal";
import type { RemoteSubmissionGateway, SubmissionRepository } from "./repositories";
import {
  prepareSubmission,
  type SubmissionCreateInput,
} from "./submissionPreparation";
import { calculateTrendRevision } from "./trendRevision";
import type {
  ModerationSubmission,
  SubmissionAuditEvent,
  StoredSubmission,
  SubmissionCreateResult,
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

export { SubmissionServiceError } from "./errors";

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

  async createSubmission(input: SubmissionCreateInput): Promise<SubmissionCreateResult> {
    const currentTrends = this.runtime.getTrends();
    const prepared = await prepareSubmission({
      input,
      config: this.config,
      currentTrends,
      probeUrl: this.probeFn,
    });

    let trackingId = generateTrackingId();
    while (await this.repository.getById(trackingId)) {
      trackingId = generateTrackingId();
    }
    const trackingAccessToken = createTrackingAccessToken();

    const createdAt = new Date().toISOString();

    const sharedFields = {
      id: trackingId,
      mode: input.mode,
      targetTrendId: prepared.candidate.id,
      proposal: prepared.proposal,
      trendTitle: prepared.summary.trendTitle,
      summary: prepared.summary,
      urlChecks: prepared.urlChecks,
      status: "pending" as const,
      origin: prepared.origin,
      ...(input.agentName?.trim() ? { agentName: input.agentName.trim() } : {}),
      sourceLocale: prepared.sourceLocale,
      missingPivotLocales: prepared.missingPivotLocales,
      ...(input.sourceSignalId?.trim()
        ? { sourceSignalId: input.sourceSignalId.trim() }
        : {}),
      accessTokenHash: hashTrackingAccessToken(trackingAccessToken),
      createdAt,
      audit: [
        {
          type: "submitted" as const,
          at: createdAt,
          actor:
            prepared.origin === "agent"
              ? ("agent" as const)
              : ("contributor" as const),
          proposal: prepared.proposal,
        },
      ],
    };

    if (this.github) {
      const pr = await this.github.createPullRequest({
        trackingId,
        trendId: prepared.candidate.id,
        yaml: prepared.yaml,
        summary: prepared.summary,
        proposal: prepared.proposal,
      });

      const record: StoredSubmission = {
        ...sharedFields,
        provider: "github",
        prNumber: pr.prNumber,
        prUrl: pr.prUrl,
        branchName: pr.branchName,
      };
      await this.repository.save(record);

      return {
        trackingId,
        provider: "github",
        status: "pending",
        origin: prepared.origin,
        missingPivotLocales: prepared.missingPivotLocales,
        trackingAccessToken,
        summary: prepared.summary,
      };
    }

    const record: StoredSubmission = {
      ...sharedFields,
      provider: "local",
    };
    await this.repository.save(record);

    return {
      trackingId,
      provider: "local",
      status: "pending",
      origin: prepared.origin,
      missingPivotLocales: prepared.missingPivotLocales,
      trackingAccessToken,
      summary: prepared.summary,
    };
  }

  async getPublicStatus(id: string, accessToken: string): Promise<PublicSubmissionStatus> {
    const submission = await this.repository.getById(id);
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
    const localItems = await this.repository.list();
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
    let item = await this.repository.getById(id);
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
      await this.repository.save(appendAudit({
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
      const updated = await this.updateStatusWithAudit(item.id, "approved", reviewNote);
      if (updated) await this.onSubmissionApproved?.(updated);
      return updated!;
    }

    await this.repository.writeApprovedTrendYaml(publishTrend.id, publishYaml);
    this.runtime.reloadArchive();
    const updated = await this.updateStatusWithAudit(item.id, "approved", reviewNote);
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

    const item = await this.repository.getById(id);
    if (!item) {
      throw new SubmissionServiceError("Submission not found", 404);
    }
    if (item.status !== "pending") {
      throw new SubmissionServiceError("Submission already reviewed", 409);
    }

    if (item.provider === "github" && item.prNumber && this.github) {
      await this.github.closePullRequest(item.prNumber);
    }

    const updated = await this.updateStatusWithAudit(item.id, "rejected", reviewNote);
    return updated!;
  }

  private async updateStatusWithAudit(
    id: string,
    status: "approved" | "rejected",
    reviewNote?: string
  ): Promise<StoredSubmission | null> {
    const updated = await this.repository.updateStatus(id, status, reviewNote);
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
