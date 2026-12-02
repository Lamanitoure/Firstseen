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

export function togglePendingExistingMode(
  current: PendingExistingMode | null,
  next: PendingExistingMode
): PendingExistingMode | null {
  return current === next ? null : next;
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
