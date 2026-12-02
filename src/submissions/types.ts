import type { Trend } from "../schema/trend.schema";
import type { ArchiveProposal } from "./proposal";

export type ContributionMode = "new" | "correction" | "earlier_trace";
export type ContributeLane = "express" | "dossier";
export type SubmissionOrigin = "human" | "agent";

export type UrlCheckCategory =
  | "reachable"
  | "redirected"
  | "unreachable"
  | "blocked"
  | "invalid"
  | "timeout";

export type MediaPreviewSupport = "template" | "oembed" | "api" | "manual_only";

export interface MediaPreviewSuggestion {
  platformId: string | null;
  support: MediaPreviewSupport;
  thumbnailUrl: string | null;
  authorName?: string;
  title?: string;
  providerName?: string;
}

export interface UrlCheckResult {
  url: string;
  ok: boolean;
  statusCategory: UrlCheckCategory;
  statusCode: number | null;
  finalUrl?: string;
  checkedAt: string;
  mediaPreview?: MediaPreviewSuggestion;
}

export interface SubmissionDiffSummary {
  mode: ContributionMode;
  trendId: string;
  trendTitle: string;
  addedSteps: Array<{ id: string; title: string; published: string; url: string }>;
  modifiedSteps: Array<{ id: string; title: string; published: string }>;
  removedSteps: string[];
  earliestBefore: string | null;
  earliestAfter: string | null;
  isEarlierTrace: boolean;
  changedFields: string[];
  contributorNote?: string;
}

export type SubmissionStatus = "pending" | "approved" | "rejected";
export type SubmissionProvider = "github" | "local";

/** Immutable review history; proposal entries always contain atomic operations. */
export interface SubmissionAuditEvent {
  type: "submitted" | "proposal_amended" | "approved" | "rejected";
  at: string;
  actor: "contributor" | "agent" | "moderator";
  note?: string;
  proposal?: ArchiveProposal;
}

export interface StoredSubmission {
  id: string;
  mode: ContributionMode;
  targetTrendId: string;
  /** Immutable command set; this is the persistent source of truth. */
  proposal?: ArchiveProposal;
  /** Read-only compatibility payload for records persisted before atomic proposals. */
  legacyCandidate?: Trend;
  trendTitle: string;
  summary: SubmissionDiffSummary;
  urlChecks: UrlCheckResult[];
  status: SubmissionStatus;
  provider: SubmissionProvider;
  origin?: SubmissionOrigin;
  agentName?: string;
  sourceLocale?: string;
  missingPivotLocales?: string[];
  sourceSignalId?: string;
  /** Hash of the capability token used by the contributor's private status link. */
  accessTokenHash?: string;
  prNumber?: number;
  prUrl?: string;
  branchName?: string;
  createdAt: string;
  audit?: SubmissionAuditEvent[];
  reviewedAt?: string;
  reviewNote?: string;
}

/** Computed when the queue is read; never persisted as an approval source. */
export interface ModerationSubmission extends StoredSubmission {
  preview: Trend | null;
  previewYaml: string | null;
  previewError?: string;
}

export interface SubmissionCreateResult {
  trackingId: string;
  provider: SubmissionProvider;
  status: SubmissionStatus;
  origin: SubmissionOrigin;
  missingPivotLocales: string[];
  /** Returned once after submission; never persisted in plaintext. */
  trackingAccessToken: string;
  summary: SubmissionDiffSummary;
}

/** The only submission information available through a contributor's private link. */
export interface PublicSubmissionStatus {
  trackingId: string;
  status: SubmissionStatus;
  createdAt: string;
  approvedTrendId?: string;
}

export type SignalMode = "new_trend" | "earlier_trace";
export type SignalStatus = "pending" | "promoted" | "rejected";

export interface SignalCreateInput {
  mode: SignalMode;
  targetTrendId?: string;
  trendTitle?: string;
  evidenceUrl: string;
  publishedApprox?: string;
  country?: string;
  note: string;
  locale?: string;
  origin?: SubmissionOrigin;
  agentName?: string;
  urlCheck?: UrlCheckResult;
}

export interface SignalRecord {
  id: string;
  mode: SignalMode;
  targetTrendId?: string;
  trendTitle: string;
  evidenceUrl: string;
  canonicalUrl: string | null;
  platform: string;
  publishedApprox?: string;
  country?: string;
  note: string;
  locale: string;
  origin: SubmissionOrigin;
  agentName?: string;
  urlCheck: UrlCheckResult;
  matchedTrendIds: string[];
  status: SignalStatus;
  provider: SubmissionProvider;
  issueNumber?: number;
  issueUrl?: string;
  /** Hash of the capability token used by the contributor's private status link. */
  accessTokenHash?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewNote?: string;
  promotedSubmissionId?: string;
  promotedTrendId?: string;
}

export interface SignalCreateResult {
  trackingId: string;
  provider: SubmissionProvider;
  status: SignalStatus;
  origin: SubmissionOrigin;
  matchedTrendIds: string[];
  urlCheck: UrlCheckResult;
  /** Returned once after submission; never persisted in plaintext. */
  trackingAccessToken: string;
}

/** The only signal information available through a contributor's private link. */
export interface PublicSignalStatus {
  trackingId: string;
  status: SignalStatus;
  createdAt: string;
  promotedTrendId?: string;
}

export interface PublicServerFeatures {
  turnstileSiteKey: string | null;
  githubConfigured: boolean;
  submissionMode: SubmissionProvider;
}

export interface ModerationAuthStatus {
  configured: boolean;
  authSource: "env" | "claimed" | "unclaimed";
}
