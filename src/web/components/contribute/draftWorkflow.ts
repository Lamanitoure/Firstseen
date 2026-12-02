import type { ContributeLane, ContributionMode, SignalRecord } from "../../../submissions/types";

export function resolveContributeLane(options: {
  initialLane?: ContributeLane;
  mode?: ContributionMode;
  targetTrendId?: string;
  signalId?: string;
  signalPrefill?: SignalRecord;
}): ContributeLane {
  if (options.initialLane === "express" || options.initialLane === "dossier") {
    return options.initialLane;
  }
  return "dossier";
}

export type PendingExistingMode = Extract<
  ContributionMode,
  "correction" | "earlier_trace"
>;

export type DossierWorkflowStage =
  | "editing_new_record"
  | "selecting_existing_record"
  | "existing_loaded";

export function togglePendingExistingMode(
  current: PendingExistingMode | null,
  next: PendingExistingMode
): PendingExistingMode | null {
  return current === next ? null : next;
}

export function resolveDossierWorkflowStage(options: {
  isExistingTrend: boolean;
  hasActiveSignal: boolean;
  pendingExistingMode: PendingExistingMode | null;
}): DossierWorkflowStage {
  if (options.isExistingTrend || options.hasActiveSignal) {
    return "existing_loaded";
  }
  if (options.pendingExistingMode !== null) {
    return "selecting_existing_record";
  }
  return "editing_new_record";
}

export function resolveDossierHeadingKey(options: {
  lane: ContributeLane;
  mode: ContributionMode;
  pendingExistingMode: PendingExistingMode | null;
}): string {
  if (options.lane === "express") {
    return "signal.lane_title";
  }
  const activeIntent =
    options.mode !== "new"
      ? options.mode
      : (options.pendingExistingMode ?? "new");
  if (activeIntent === "earlier_trace") {
    return "contribute.title_earlier_trace";
  }
  if (activeIntent === "correction") {
    return "contribute.title_correction";
  }
  return "contribute.title";
}

export function resolveDossierSubtitleKey(options: {
  lane: ContributeLane;
  workflowStage: DossierWorkflowStage;
  pendingExistingMode: PendingExistingMode | null;
}): string | null {
  if (options.lane !== "dossier") {
    return null;
  }
  if (options.workflowStage === "existing_loaded") {
    return null;
  }
  if (options.workflowStage === "selecting_existing_record") {
    return options.pendingExistingMode === "earlier_trace"
      ? "contribute.mode_earlier_description"
      : "contribute.mode_correction_description";
  }
  return "contribute.human_subtitle";
}

export function filterExistingTrendOptions<
  T extends { id: string; title: string },
>(options: T[], searchQuery: string): T[] {
  const query = searchQuery.trim().toLocaleLowerCase();
  if (!query) return options;
  return options.filter((option) =>
    `${option.title} ${option.id}`.toLocaleLowerCase().includes(query)
  );
}

export function parseApproxPublishedDate(raw?: string): {
  published: string;
  datePrecision: "day" | "month" | "year";
} {
  const trimmed = (raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return { published: trimmed, datePrecision: "day" };
  if (/^\d{4}-\d{2}$/.test(trimmed)) return { published: `${trimmed}-01`, datePrecision: "month" };
  if (/^\d{4}$/.test(trimmed)) return { published: `${trimmed}-01-01`, datePrecision: "year" };
  return { published: "", datePrecision: "day" };
}
