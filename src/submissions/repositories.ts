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

export interface SubmissionRepository {
  list(): StoredSubmission[];
  getById(id: string): StoredSubmission | null;
  save(submission: StoredSubmission): StoredSubmission;
  updateStatus(
    id: string,
    status: SubmissionStatus,
    reviewNote?: string
  ): StoredSubmission | null;
  writeApprovedTrendYaml(trendId: string, yamlContent: string): string;
}

export interface SignalStatusUpdate {
  status: SignalStatus;
  reviewNote?: string;
  promotedSubmissionId?: string;
  promotedTrendId?: string;
}

export interface SignalRepository {
  list(): SignalRecord[];
  getById(id: string): SignalRecord | null;
  save(signal: SignalRecord): SignalRecord;
  updateStatus(id: string, patch: SignalStatusUpdate): SignalRecord | null;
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
