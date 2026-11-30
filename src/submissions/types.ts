import type { Trend } from "../schema/trend.schema";

export type ContributionMode = "new" | "correction" | "earlier_trace";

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
  trendTitle: string;
  yaml: string;
  candidate: Trend;
  summary: SubmissionDiffSummary;
  urlChecks: UrlCheckResult[];
  status: SubmissionStatus;
  provider: SubmissionProvider;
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
  prNumber?: number;
  prUrl?: string;
  summary: SubmissionDiffSummary;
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
