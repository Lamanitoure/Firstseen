import type { Trend } from "../schema/trend.schema";
import type { ArchiveOperation } from "./proposal";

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

export interface UrlCheckResult {
  url: string;
  ok: boolean;
  statusCategory: UrlCheckCategory;
  statusCode: number | null;
  finalUrl?: string;
  checkedAt: string;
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

export interface StoredSubmission {
  id: string;
  mode: ContributionMode;
  targetTrendId: string;
  /** Revision of the target when the proposal was created; null for a new trend. */
  baseTrendRevision: string | null;
  trendTitle: string;
  yaml: string;
  candidate: Trend;
  /** Auditable mutation set. Approval applies this, never the candidate snapshot. */
  operations: ArchiveOperation[];
  summary: SubmissionDiffSummary;
  urlChecks: UrlCheckResult[];
  status: SubmissionStatus;
  provider: SubmissionProvider;
  origin?: SubmissionOrigin;
  agentName?: string;
  sourceLocale?: string;
  missingPivotLocales?: string[];
  sourceSignalId?: string;
  prNumber?: number;
  prUrl?: string;
  branchName?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface SubmissionCreateResult {
  trackingId: string;
  provider: SubmissionProvider;
  status: SubmissionStatus;
  origin: SubmissionOrigin;
  missingPivotLocales: string[];
  prNumber?: number;
  prUrl?: string;
  summary: SubmissionDiffSummary;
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
  issueNumber?: number;
  issueUrl?: string;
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
