import type { Trend } from "../../../schema/trend.schema";
import type { SignalRecord, SignalStatus } from "../../../submissions/types";
import type { ModerationSubmission, SubmissionStatus } from "../../../submissions/types";
import {
  compileTrendProposal,
  type ArchiveProposal,
  type ArchiveProposalCommand,
} from "../../../submissions/proposal";

export interface PivotFieldEdits {
  trendName: string;
  trendSummary: string;
  contentTitles: Record<string, string>;
  claimTexts: Record<string, string>;
}

export interface MissingPivotSpec {
  missingTrendName: boolean;
  missingTrendSummary: boolean;
  missingContentIds: string[];
  missingClaimIds: string[];
}

export function inspectMissingPivotFields(
  candidate: Trend,
  defaultLocale: string
): MissingPivotSpec {
  const missingTrendName = !candidate.names[defaultLocale]?.trim();
  const missingTrendSummary = !candidate.summary[defaultLocale]?.trim();
  const missingContentIds = candidate.contents
    .filter((c) => !c.title[defaultLocale]?.trim())
    .map((c) => c.id);
  const missingClaimIds = candidate.claims
    .filter((cl) => !cl.text[defaultLocale]?.trim())
    .map((cl) => cl.id);

  return {
    missingTrendName,
    missingTrendSummary,
    missingContentIds,
    missingClaimIds,
  };
}

export function createInitialPivotEdits(
  candidate: Trend,
  defaultLocale: string
): PivotFieldEdits {
  const contentTitles: Record<string, string> = {};
  for (const step of candidate.contents) {
    contentTitles[step.id] = step.title[defaultLocale] ?? "";
  }
  const claimTexts: Record<string, string> = {};
  for (const claim of candidate.claims) {
    claimTexts[claim.id] = claim.text[defaultLocale] ?? "";
  }
  return {
    trendName: candidate.names[defaultLocale] ?? "",
    trendSummary: candidate.summary[defaultLocale] ?? "",
    contentTitles,
    claimTexts,
  };
}

export function applyPivotTranslations(
  candidate: Trend,
  edits: PivotFieldEdits,
  defaultLocale: string
): Trend {
  const names = { ...candidate.names };
  if (edits.trendName.trim()) {
    names[defaultLocale] = edits.trendName.trim();
  }

  const summary = { ...candidate.summary };
  if (edits.trendSummary.trim()) {
    summary[defaultLocale] = edits.trendSummary.trim();
  }

  const contents = candidate.contents.map((step) => {
    const nextTitle = (edits.contentTitles[step.id] ?? "").trim();
    if (!nextTitle) return step;
    return {
      ...step,
      title: {
        ...step.title,
        [defaultLocale]: nextTitle,
      },
    };
  });

  const claims = candidate.claims.map((claim) => {
    const nextText = (edits.claimTexts[claim.id] ?? "").trim();
    if (!nextText) return claim;
    return {
      ...claim,
      text: {
        ...claim.text,
        [defaultLocale]: nextText,
      },
    };
  });

  return {
    ...candidate,
    names,
    summary,
    contents,
    claims,
  };
}

export function hasCompletePivotEdits(
  candidate: Trend,
  edits: PivotFieldEdits,
  defaultLocale: string
): boolean {
  const patched = applyPivotTranslations(candidate, edits, defaultLocale);
  const spec = inspectMissingPivotFields(patched, defaultLocale);
  return (
    !spec.missingTrendName &&
    !spec.missingTrendSummary &&
    spec.missingContentIds.length === 0 &&
    spec.missingClaimIds.length === 0
  );
}

/**
 * Keeps moderation edits auditable: replace a creation payload, or append
 * narrowly-scoped translation operations after the submitted command set.
 */
export function buildPivotApprovalProposal(
  proposal: ArchiveProposal,
  preview: Trend,
  edits: PivotFieldEdits,
  defaultLocale: string
): ArchiveProposalCommand {
  const translated = applyPivotTranslations(preview, edits, defaultLocale);
  const createOperation = proposal.operations.find(
    (operation) => operation.type === "create_trend"
  );

  if (createOperation) {
    return {
      targetTrendId: proposal.targetTrendId,
      operations: [{ type: "create_trend", trend: translated }],
    };
  }

  return {
    targetTrendId: proposal.targetTrendId,
    operations: [
      ...proposal.operations,
      ...compileTrendProposal(preview, translated),
    ],
  };
}

export type ModerationQueueTypeFilter = "all" | "signals" | "submissions";
export type ModerationStatusFilter = "pending" | "all";

export type UnifiedModerationEntry =
  | { kind: "signal"; createdAt: string; item: SignalRecord }
  | { kind: "submission"; createdAt: string; item: ModerationSubmission };

function isSignalPending(status: SignalStatus): boolean {
  return status === "pending";
}

function isSubmissionPending(status: SubmissionStatus): boolean {
  return status === "pending";
}

export function buildUnifiedModerationQueue(options: {
  signals: SignalRecord[];
  submissions: ModerationSubmission[];
  typeFilter: ModerationQueueTypeFilter;
  statusFilter: ModerationStatusFilter;
}): UnifiedModerationEntry[] {
  const { signals, submissions, typeFilter, statusFilter } = options;
  const entries: UnifiedModerationEntry[] = [];

  if (typeFilter === "all" || typeFilter === "signals") {
    for (const signal of signals) {
      if (statusFilter === "pending" && !isSignalPending(signal.status)) {
        continue;
      }
      entries.push({ kind: "signal", createdAt: signal.createdAt, item: signal });
    }
  }

  if (typeFilter === "all" || typeFilter === "submissions") {
    for (const submission of submissions) {
      if (statusFilter === "pending" && !isSubmissionPending(submission.status)) {
        continue;
      }
      entries.push({
        kind: "submission",
        createdAt: submission.createdAt,
        item: submission,
      });
    }
  }

  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
