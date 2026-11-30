import { pickLocalizedText, pickOriginalText } from "../core/iso";
import type { Trend } from "../schema/trend.schema";
import type { ContributionMode, SubmissionDiffSummary } from "./types";

function earliestPublished(contents: Trend["contents"]): string | null {
  if (contents.length === 0) return null;
  let earliest = contents[0].published;
  for (const step of contents) {
    if (step.published < earliest) earliest = step.published;
  }
  return earliest;
}

export function buildSubmissionDiffSummary(options: {
  mode: ContributionMode;
  candidate: Trend;
  existing?: Trend | null;
  defaultLocale: string;
  contributorNote?: string;
}): SubmissionDiffSummary {
  const { mode, candidate, existing, defaultLocale, contributorNote } = options;
  const trendTitle = pickOriginalText(candidate.names, candidate.name_origin_locale) || candidate.id;
  const earliestAfter = earliestPublished(candidate.contents);
  const earliestBefore = existing ? earliestPublished(existing.contents) : null;
  const isEarlierTrace = Boolean(
    earliestBefore && earliestAfter && earliestAfter < earliestBefore
  );

  if (!existing) {
    return {
      mode,
      trendId: candidate.id,
      trendTitle,
      addedSteps: candidate.contents.map((step) => ({
        id: step.id,
        title: pickLocalizedText(step.title, defaultLocale, defaultLocale) || step.id,
        published: step.published,
        url: step.url,
      })),
      modifiedSteps: [],
      removedSteps: [],
      earliestBefore: null,
      earliestAfter,
      isEarlierTrace: false,
      changedFields: ["new_record"],
      ...(contributorNote?.trim() ? { contributorNote: contributorNote.trim() } : {}),
    };
  }

  const existingById = new Map(existing.contents.map((c) => [c.id, c]));
  const candidateById = new Map(candidate.contents.map((c) => [c.id, c]));

  const addedSteps: SubmissionDiffSummary["addedSteps"] = [];
  const modifiedSteps: SubmissionDiffSummary["modifiedSteps"] = [];
  const removedSteps: string[] = [];

  for (const step of candidate.contents) {
    const prev = existingById.get(step.id);
    const stepTitle = pickLocalizedText(step.title, defaultLocale, defaultLocale) || step.id;
    if (!prev) {
      addedSteps.push({
        id: step.id,
        title: stepTitle,
        published: step.published,
        url: step.url,
      });
    } else if (JSON.stringify(prev) !== JSON.stringify(step)) {
      modifiedSteps.push({
        id: step.id,
        title: stepTitle,
        published: step.published,
      });
    }
  }

  for (const prev of existing.contents) {
    if (!candidateById.has(prev.id)) {
      removedSteps.push(prev.id);
    }
  }

  const changedFields: string[] = [];
  if (existing.kind !== candidate.kind) changedFields.push("kind");
  if (JSON.stringify(existing.names) !== JSON.stringify(candidate.names)) {
    changedFields.push("names");
  }
  if (JSON.stringify(existing.summary) !== JSON.stringify(candidate.summary)) {
    changedFields.push("summary");
  }
  if (JSON.stringify(existing.aliases) !== JSON.stringify(candidate.aliases)) {
    changedFields.push("aliases");
  }
  if (JSON.stringify(existing.motifs) !== JSON.stringify(candidate.motifs)) {
    changedFields.push("motifs");
  }
  if (JSON.stringify(existing.creators) !== JSON.stringify(candidate.creators)) {
    changedFields.push("creators");
  }
  if (JSON.stringify(existing.claims) !== JSON.stringify(candidate.claims)) {
    changedFields.push("claims");
  }
  if (addedSteps.length > 0 || modifiedSteps.length > 0 || removedSteps.length > 0) {
    changedFields.push("contents");
  }

  return {
    mode,
    trendId: candidate.id,
    trendTitle,
    addedSteps,
    modifiedSteps,
    removedSteps,
    earliestBefore,
    earliestAfter,
    isEarlierTrace,
    changedFields,
    ...(contributorNote?.trim() ? { contributorNote: contributorNote.trim() } : {}),
  };
}
