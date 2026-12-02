import type { AppConfig } from "../../types";
import { resolvePlatformForUrlInput } from "../../utils/platformMeta";
import type { ContentDraft, SourceDraft } from "./draftTypes";

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function slugifyTrendName(
  rawName: string,
  existingIds?: ReadonlySet<string>,
  allowExistingId?: string
): string {
  const base = rawName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const candidate = base || "new-trend";
  if (!existingIds || candidate === allowExistingId || !existingIds.has(candidate)) {
    return candidate;
  }
  let n = 2;
  while (existingIds.has(`${candidate}-${n}`) && `${candidate}-${n}` !== allowExistingId) {
    n += 1;
  }
  return `${candidate}-${n}`;
}

export function nextSequentialId(prefix: string, existingIds: readonly string[]): string {
  const taken = new Set(existingIds);
  let n = existingIds.length + 1;
  while (taken.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

export function createEmptySource(config: AppConfig): SourceDraft {
  return {
    url: "",
    title: "",
    publisher: "",
    kind: config.taxonomy.source_kinds[0]?.id ?? "press",
    retrieved: todayIso(),
  };
}

export function createEmptyStep(
  index: number,
  creatorId: string,
  config: AppConfig,
  prefillUrl?: string
): ContentDraft {
  const defaultPlatform = config.platforms[0]?.id ?? "tiktok";
  const platform = prefillUrl
    ? resolvePlatformForUrlInput(prefillUrl, defaultPlatform, config.platforms)
    : defaultPlatform;
  return {
    id: `c${index}`,
    title: {}, description: {}, platform, account: "", creator: creatorId,
    published: "",
    date_precision: config.taxonomy.date_precision[0]?.id ?? "day",
    country: "",
    country_meaning: config.taxonomy.country_meaning[0]?.id ?? "documented_in",
    url: prefillUrl ?? "",
    availability: config.taxonomy.availability_statuses[0]?.id ?? "available",
    archive_url: "",
    mediaType: "none", mediaVideoUrl: "", mediaEmbedUrl: "", mediaPlatformThumbnailUrl: "",
    mediaIllustrationUrl: "", mediaVisualPreference: "platform_thumbnail", mediaDurationSec: "",
    derives_from: [],
    certainty: config.taxonomy.certainty_levels[0]?.id ?? "documented",
    sources: [],
  };
}
