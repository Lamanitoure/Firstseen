import { dump as dumpYaml } from "js-yaml";
import type { IndexEntry } from "../../../core/export";
import type { ValidationIssue } from "../../../core/validator";
import type { AppConfig } from "../../types";
import { resolvePlatformForUrlInput } from "../../utils/platformMeta";

export type WizardStep = 1 | 2 | 3;

export interface CreatorDraft {
  id: string;
  display: string;
  ref: string;
  identity_source: string;
}

export interface DerivationDraft {
  id: string;
  type: string;
}

export interface SourceDraft {
  url: string;
  title: string;
  publisher: string;
  kind: string;
  retrieved: string;
}

export interface ContentDraft {
  id: string;
  title: Record<string, string>;
  description: Record<string, string>;
  platform: string;
  account: string;
  creator: string;
  published: string;
  date_precision: string;
  country: string;
  country_meaning: string;
  url: string;
  availability: string;
  archive_url: string;
  mediaType: "none" | "video" | "audio" | "image" | "embed";
  mediaVideoUrl: string;
  mediaEmbedUrl: string;
  mediaThumbnailUrl: string;
  mediaDurationSec: string;
  derives_from: DerivationDraft[];
  certainty: string;
  sources: SourceDraft[];
}

export interface ClaimDraft {
  id: string;
  by: string;
  text: Record<string, string>;
  certainty: string;
  contradicted_by: string[];
  sources: SourceDraft[];
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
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
  const resolvedPlatform = prefillUrl
    ? resolvePlatformForUrlInput(prefillUrl, defaultPlatform, config.platforms)
    : defaultPlatform;

  return {
    id: `c${index}`,
    title: {},
    description: {},
    platform: resolvedPlatform,
    account: "",
    creator: creatorId,
    published: todayIso(),
    date_precision: config.taxonomy.date_precision[0]?.id ?? "day",
    country: "",
    country_meaning: config.taxonomy.country_meaning[0]?.id ?? "documented_in",
    url: prefillUrl ?? "",
    availability: config.taxonomy.availability_statuses[0]?.id ?? "available",
    archive_url: "",
    mediaType: "none",
    mediaVideoUrl: "",
    mediaEmbedUrl: "",
    mediaThumbnailUrl: "",
    mediaDurationSec: "",
    derives_from: [],
    certainty: config.taxonomy.certainty_levels[0]?.id ?? "documented",
    sources: [createEmptySource(config)],
  };
}

function buildLocalizedRecord(
  values: Record<string, string>,
  defaultLocale: string,
  includeEmptyDefault: boolean
): Record<string, string> {
  const out: Record<string, string> = {};
  if (includeEmptyDefault) {
    out[defaultLocale] = (values[defaultLocale] ?? "").trim();
  }
  for (const [code, raw] of Object.entries(values)) {
    const trimmed = raw.trim();
    if (trimmed) out[code] = trimmed;
  }
  return out;
}

function serializeSources(sources: SourceDraft[]): Array<Record<string, unknown>> {
  return sources.map((src) => {
    const out: Record<string, unknown> = {
      url: src.url.trim(),
      retrieved: src.retrieved.trim(),
    };
    if (src.title.trim()) out.title = src.title.trim();
    if (src.publisher.trim()) out.publisher = src.publisher.trim();
    if (src.kind) out.kind = src.kind;
    return out;
  });
}

export function buildCandidateTrendObject(input: {
  trendId: string;
  kind: string;
  names: Record<string, string>;
  aliasesRaw: string;
  motifsRaw: string;
  summaries: Record<string, string>;
  creators: CreatorDraft[];
  contents: ContentDraft[];
  claims: ClaimDraft[];
  defaultLocale: string;
}): Record<string, unknown> {
  const splitList = (raw: string) =>
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  return {
    id: input.trendId.trim(),
    kind: input.kind,
    names: buildLocalizedRecord(input.names, input.defaultLocale, true),
    aliases: splitList(input.aliasesRaw),
    motifs: splitList(input.motifsRaw),
    summary: buildLocalizedRecord(input.summaries, input.defaultLocale, true),
    creators: input.creators.map((cr) => {
      const out: Record<string, unknown> = {
        id: cr.id.trim(),
        display: cr.display.trim(),
      };
      if (cr.ref.trim()) out.ref = cr.ref.trim();
      if (cr.identity_source.trim()) {
        out.identity_source = cr.identity_source.trim();
      }
      return out;
    }),
    contents: input.contents.map((step) => {
      const countryCode = step.country.trim().toUpperCase();
      const description = buildLocalizedRecord(
        step.description,
        input.defaultLocale,
        false
      );
      const out: Record<string, unknown> = {
        id: step.id.trim(),
        title: buildLocalizedRecord(step.title, input.defaultLocale, true),
        ...(Object.keys(description).length > 0 ? { description } : {}),
        platform: step.platform,
        account: step.account.trim(),
        creator: step.creator,
        published: step.published.trim(),
        date_precision: step.date_precision,
        country: countryCode || null,
        country_meaning: countryCode ? step.country_meaning : null,
        url: step.url.trim(),
        availability: step.availability,
      };
      if (step.archive_url.trim()) out.archive_url = step.archive_url.trim();
      if (step.mediaType !== "none") {
        const media: Record<string, unknown> = { type: step.mediaType };
        if (step.mediaVideoUrl.trim()) media.video_url = step.mediaVideoUrl.trim();
        if (step.mediaEmbedUrl.trim()) media.embed_url = step.mediaEmbedUrl.trim();
        if (step.mediaThumbnailUrl.trim()) {
          media.thumbnail_url = step.mediaThumbnailUrl.trim();
        }
        const dur = Number.parseInt(step.mediaDurationSec.trim(), 10);
        if (Number.isFinite(dur) && dur > 0) media.duration_sec = dur;
        out.media = media;
      }
      out.derives_from = step.derives_from
        .filter((d) => d.id.trim().length > 0)
        .map((d) => ({ id: d.id.trim(), type: d.type }));
      out.certainty = step.certainty;
      out.sources = serializeSources(step.sources);
      return out;
    }),
    claims: input.claims.map((cl) => ({
      id: cl.id.trim(),
      by: cl.by,
      text: buildLocalizedRecord(cl.text, input.defaultLocale, true),
      sources: serializeSources(cl.sources),
      contradicted_by: cl.contradicted_by,
      certainty: cl.certainty,
    })),
  };
}

export function serializeTrendYaml(candidate: Record<string, unknown>): string {
  return dumpYaml(candidate, { lineWidth: 100, noRefs: true });
}

export function countIssuesByStep(
  issues: ValidationIssue[]
): Record<WizardStep, number> {
  const counts: Record<WizardStep, number> = { 1: 0, 2: 0, 3: 0 };
  for (const issue of issues) {
    if (issue.path.startsWith("claims")) {
      counts[3] += 1;
    } else if (issue.path.startsWith("contents")) {
      counts[2] += 1;
    } else {
      counts[1] += 1;
    }
  }
  return counts;
}

export interface ArchiveMotifSuggestion {
  id: string;
  count: number;
}

export function collectArchiveMotifs(
  trends: IndexEntry[]
): ArchiveMotifSuggestion[] {
  const counts = new Map<string, number>();
  for (const trend of trends) {
    if (trend.fixture) continue;
    for (const raw of trend.motifs) {
      const id = raw.trim();
      if (!id) continue;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.id.localeCompare(b.id)));
}

export function parseMotifsCsv(motifsRaw: string): string[] {
  return motifsRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function toggleMotifInCsv(motifsRaw: string, motifId: string): string {
  const cleanTarget = motifId.trim();
  if (!cleanTarget) return motifsRaw;
  const current = parseMotifsCsv(motifsRaw);
  const exists = current.includes(cleanTarget);
  const next = exists
    ? current.filter((item) => item !== cleanTarget)
    : [...current, cleanTarget];
  return next.join(", ");
}

export function buildContributionIssueHref(
  repoUrl: string,
  defaultName: string,
  yamlOutput: string
): string | null {
  if (!repoUrl) return null;
  const title = encodeURIComponent(`[Trend] ${defaultName}`);
  const body = encodeURIComponent(`\`\`\`yaml\n${yamlOutput}\`\`\``);
  return `${repoUrl.replace(/\/+$/, "")}/issues/new?title=${title}&body=${body}`;
}
