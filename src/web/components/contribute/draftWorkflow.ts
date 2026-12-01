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
