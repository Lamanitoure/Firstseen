import type {
  SignalRecord,
  SignalStatus,
  StoredSubmission,
  SubmissionDiffSummary,
  SubmissionStatus,
} from "./types";
import type { ArchiveProposal } from "./proposal";
import type { Trend } from "../schema/trend.schema";

export interface PullRequestTrendSnapshot {
  trend: Trend;
  headSha: string;
}

export type MaybePromise<T> = T | Promise<T>;

export interface SubmissionRepository {
  list(): MaybePromise<StoredSubmission[]>;
  getById(id: string): MaybePromise<StoredSubmission | null>;
  save(submission: StoredSubmission): MaybePromise<StoredSubmission>;
  updateStatus(
    id: string,
    status: SubmissionStatus,
    reviewNote?: string
  ): MaybePromise<StoredSubmission | null>;
  writeApprovedTrendYaml(trendId: string, yamlContent: string): MaybePromise<string>;
}

export interface SignalStatusUpdate {
  status: SignalStatus;
  reviewNote?: string;
  promotedSubmissionId?: string;
  promotedTrendId?: string;
}

export interface SignalRepository {
  list(): MaybePromise<SignalRecord[]>;
  getById(id: string): MaybePromise<SignalRecord | null>;
  save(signal: SignalRecord): MaybePromise<SignalRecord>;
  updateStatus(id: string, patch: SignalStatusUpdate): MaybePromise<SignalRecord | null>;
}

export interface RemoteSubmissionGateway {
  createPullRequest(input: {
    trackingId: string;
    trendId: string;
    yaml: string;
    summary: SubmissionDiffSummary;
    proposal: ArchiveProposal;
  }): Promise<{ prNumber: number; prUrl: string; branchName: string }>;
  listOpenSubmissionPrs(): Promise<StoredSubmission[]>;
  readPullRequestTrend(
    prNumber: number,
    trendId: string
  ): Promise<PullRequestTrendSnapshot>;
  mergePullRequest(prNumber: number, expectedHeadSha?: string): Promise<void>;
  closePullRequest(prNumber: number): Promise<void>;
}

export interface RemoteSignalGateway {
  createSignalIssue(signal: SignalRecord): Promise<{
    issueNumber: number;
    issueUrl: string;
  }>;
  listOpenSignalIssues(): Promise<SignalRecord[]>;
  closeSignalIssue(issueNumber: number, comment?: string): Promise<void>;
}
