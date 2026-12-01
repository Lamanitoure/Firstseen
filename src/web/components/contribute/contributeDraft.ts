import { dump as dumpYaml } from "js-yaml";
import type { IndexEntry, ExportedTrendPayload } from "../../../core/export";
import type { ValidationIssue } from "../../../core/validator";
import type { ContributeLane, ContributionMode, SignalRecord } from "../../../submissions/types";
import { t, tf } from "../../utils/i18nFormat";
import type { AppConfig } from "../../types";
import { resolvePlatformForUrlInput } from "../../utils/platformMeta";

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
  if (
    options.signalId ||
    options.signalPrefill ||
    options.targetTrendId ||
    options.mode === "correction" ||
    options.mode === "earlier_trace"
  ) {
    return "dossier";
  }
  return "dossier";
}

export function parseApproxPublishedDate(raw?: string): {
  published: string;
  datePrecision: "day" | "month" | "year";
} {
  const trimmed = (raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { published: trimmed, datePrecision: "day" };
  }
  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    return { published: `${trimmed}-01`, datePrecision: "month" };
  }
  if (/^\d{4}$/.test(trimmed)) {
    return { published: `${trimmed}-01-01`, datePrecision: "year" };
  }
  return { published: "", datePrecision: "day" };
}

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

export interface HydratedContributeDraft {
  trendId: string;
  kind: string;
  names: Record<string, string>;
  nameOriginLocale: string;
  aliasesRaw: string;
  motifsRaw: string;
  summaries: Record<string, string>;
  creators: CreatorDraft[];
  contents: ContentDraft[];
  claims: ClaimDraft[];
  focusedStepIndex: number | null;
}

export interface HumanDiagnostic {
  step: WizardStep;
  code: string;
  path: string;
  message: string;
}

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
  while (taken.has(`${prefix}${n}`)) {
    n += 1;
  }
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
    // A date must be supplied deliberately. Pre-filling today can turn an
    // unfinished contribution into a plausible but false archive record.
    published: "",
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
    // The content URL is its primary public evidence. Supplemental sources
    // are opt-in and are materialized at export time (see buildTraceSources).
    sources: [],
  };
}

export function hydrateDraftFromTrend(
  payload: ExportedTrendPayload,
  mode: ContributionMode,
  config: AppConfig
): HydratedContributeDraft {
  const creators: CreatorDraft[] = payload.creators.map((c) => ({
    id: c.id,
    display: c.display,
    ref: c.ref ?? "",
    identity_source: c.identity_source ?? "",
  }));

  const contents: ContentDraft[] = payload.contents.map((step) => ({
    id: step.id,
    title: { ...step.title },
    description: step.description ? { ...step.description } : {},
    platform: step.platform,
    account: step.account,
    creator: step.creator,
    published: step.published,
    date_precision: step.date_precision,
    country: step.country ?? "",
    country_meaning:
      step.country_meaning ?? config.taxonomy.country_meaning[0]?.id ?? "documented_in",
    url: step.url,
    availability: step.availability,
    archive_url: step.archive_url ?? "",
    mediaType: step.media?.type ?? "none",
    mediaVideoUrl: step.media?.video_url ?? "",
    mediaEmbedUrl: step.media?.embed_url ?? "",
    mediaThumbnailUrl: step.media?.thumbnail_url ?? "",
    mediaDurationSec:
      typeof step.media?.duration_sec === "number"
        ? String(step.media.duration_sec)
        : "",
    derives_from: step.derives_from.map((d) => ({ id: d.id, type: d.type })),
    certainty: step.certainty,
    sources: step.sources.map((s) => ({
      url: s.url,
      title: s.title ?? "",
      publisher: s.publisher ?? "",
      kind: s.kind ?? config.taxonomy.source_kinds[0]?.id ?? "press",
      retrieved: s.retrieved,
    })),
  }));

  const claims: ClaimDraft[] = payload.claims.map((cl) => ({
    id: cl.id,
    by: cl.by,
    text: { ...cl.text },
    certainty: cl.certainty,
    contradicted_by: [...cl.contradicted_by],
    sources: cl.sources.map((s) => ({
      url: s.url,
      title: s.title ?? "",
      publisher: s.publisher ?? "",
      kind: s.kind ?? config.taxonomy.source_kinds[0]?.id ?? "press",
      retrieved: s.retrieved,
    })),
  }));

  let focusedStepIndex: number | null = null;
  if (mode === "earlier_trace") {
    const newId = nextSequentialId(
      "c",
      contents.map((c) => c.id)
    );
    const num = Number.parseInt(newId.slice(1), 10) || contents.length + 1;
    const newStep = createEmptyStep(
      num,
      creators[0]?.id ?? "p1",
      config
    );
    newStep.id = newId;
    newStep.published = "";
    newStep.certainty = config.taxonomy.certainty_levels[1]?.id ?? "probable";
    contents.unshift(newStep);
    focusedStepIndex = 0;
  }

  return {
    trendId: payload.id,
    kind: payload.kind,
    names: { ...payload.names },
    nameOriginLocale: payload.name_origin_locale,
    aliasesRaw: payload.aliases.join(", "),
    motifsRaw: payload.motifs.join(", "),
    summaries: { ...payload.summary },
    creators:
      creators.length > 0
        ? creators
        : [{ id: "p1", display: "", ref: "", identity_source: "" }],
    contents,
    claims,
    focusedStepIndex,
  };
}

export interface HydratedSignalDossier {
  mode: ContributionMode;
  targetTrendId?: string;
  sourceSignalId: string;
  contributorNote: string;
  draft: HydratedContributeDraft;
}

export function hydrateDraftFromSignal(
  signal: SignalRecord,
  config: AppConfig,
  existingTrend?: ExportedTrendPayload | null,
  existingTrendIds?: ReadonlySet<string>
): HydratedSignalDossier {
  const { published, datePrecision } = parseApproxPublishedDate(
    signal.publishedApprox
  );
  const locale = signal.locale || config.default_locale;
  const resolvedPlatform = resolvePlatformForUrlInput(
    signal.evidenceUrl,
    signal.platform || config.platforms[0]?.id || "tiktok",
    config.platforms
  );
  const sourceKind =
    config.taxonomy.source_kinds.find((k) => k.id === "platform_post")?.id ??
    config.taxonomy.source_kinds[0]?.id ??
    "press";

  if (signal.mode === "earlier_trace" && existingTrend) {
    const baseDraft = hydrateDraftFromTrend(existingTrend, "earlier_trace", config);
    const firstStep = baseDraft.contents[0];
    if (firstStep) {
      firstStep.title = {
        ...firstStep.title,
        ...(signal.trendTitle ? { [locale]: signal.trendTitle } : {}),
      };
      firstStep.platform = resolvedPlatform;
      firstStep.url = signal.evidenceUrl;
      firstStep.published = published;
      firstStep.date_precision = datePrecision;
      firstStep.country = signal.country ?? "";
      firstStep.sources = [
        {
          url: signal.evidenceUrl,
          title: signal.trendTitle || "",
          publisher: "",
          kind: sourceKind,
          retrieved: todayIso(),
        },
      ];
    }
    return {
      mode: "earlier_trace",
      targetTrendId: existingTrend.id,
      sourceSignalId: signal.id,
      contributorNote: signal.note,
      draft: baseDraft,
    };
  }

  const slug = slugifyTrendName(signal.trendTitle, existingTrendIds);
  const step = createEmptyStep(1, "p1", config, signal.evidenceUrl);
  step.platform = resolvedPlatform;
  step.published = published;
  step.date_precision = published ? datePrecision : "day";
  step.country = signal.country ?? "";
  step.title = signal.trendTitle ? { [locale]: signal.trendTitle } : {};
  step.sources = [
    {
      url: signal.evidenceUrl,
      title: signal.trendTitle || "",
      publisher: "",
      kind: sourceKind,
      retrieved: todayIso(),
    },
  ];

  return {
    mode: "new",
    sourceSignalId: signal.id,
    contributorNote: signal.note,
    draft: {
      trendId: slug,
      kind: config.taxonomy.kinds[0]?.id ?? "dance",
      names: signal.trendTitle ? { [locale]: signal.trendTitle } : {},
      nameOriginLocale: locale,
      aliasesRaw: "",
      motifsRaw: "",
      summaries: signal.note ? { [locale]: signal.note } : {},
      creators: [{ id: "p1", display: "", ref: "", identity_source: "" }],
      contents: [step],
      claims: [],
      focusedStepIndex: 0,
    },
  };
}

function buildLocalizedRecord(
  values: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [code, raw] of Object.entries(values)) {
    const trimmed = raw.trim();
    if (trimmed) out[code] = trimmed;
  }
  return out;
}

function serializeSources(sources: SourceDraft[]): Array<Record<string, unknown>> {
  return sources.filter((src) => src.url.trim()).map((src) => {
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

function buildTraceSources(
  sources: SourceDraft[],
  contentUrl: string
): Array<Record<string, unknown>> {
  const supplementalSources = serializeSources(sources);
  if (supplementalSources.length > 0) return supplementalSources;

  const url = contentUrl.trim();
  return url
    ? [
        {
          url,
          kind: "platform_post",
          retrieved: todayIso(),
        },
      ]
    : [];
}

export function buildCandidateTrendObject(input: {
  trendId: string;
  kind: string;
  names: Record<string, string>;
  nameOriginLocale: string;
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
    names: buildLocalizedRecord(input.names),
    name_origin_locale: input.nameOriginLocale,
    aliases: splitList(input.aliasesRaw),
    motifs: splitList(input.motifsRaw),
    summary: buildLocalizedRecord(input.summaries),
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
      const description = buildLocalizedRecord(step.description);
      const out: Record<string, unknown> = {
        id: step.id.trim(),
        title: buildLocalizedRecord(step.title),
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
      out.sources = buildTraceSources(step.sources, step.url);
      return out;
    }),
    claims: input.claims.map((cl) => ({
      id: cl.id.trim(),
      by: cl.by,
      text: buildLocalizedRecord(cl.text),
      sources: serializeSources(cl.sources),
      contradicted_by: cl.contradicted_by,
      certainty: cl.certainty,
    })),
  };
}

export function serializeTrendYaml(candidate: Record<string, unknown>): string {
  return dumpYaml(candidate, { lineWidth: 100, noRefs: true });
}

export function issueStep(path: string): WizardStep {
  if (path.startsWith("claims")) return 3;
  if (path.startsWith("contents")) return 2;
  return 1;
}

export function countIssuesByStep(
  issues: ValidationIssue[]
): Record<WizardStep, number> {
  const counts: Record<WizardStep, number> = { 1: 0, 2: 0, 3: 0 };
  for (const issue of issues) {
    counts[issueStep(issue.path)] += 1;
  }
  return counts;
}

function extractStepNumber(path: string): number | null {
  const m = path.match(/contents\.(\d+)/) ?? path.match(/contents\[(\d+)\]/);
  if (!m) return null;
  const idx = Number.parseInt(m[1], 10);
  return Number.isFinite(idx) ? idx + 1 : null;
}

export function mapIssueToPlainMessage(
  issue: ValidationIssue,
  config: AppConfig,
  strings: Record<string, string>
): string {
  const p = issue.path;
  const stepNum = extractStepNumber(p);
  const stepPrefix = stepNum
    ? `${t(strings, "contribute.human_step_prefix", "Step")} ${stepNum}: `
    : "";

  if (p.startsWith("names")) {
    return t(strings, "contribute.human_err_trend_name");
  }
  if (p.startsWith("summary")) {
    return t(strings, "contribute.human_err_summary");
  }
  if (p.includes("creators") && p.includes("display")) {
    return t(strings, "contribute.human_err_creator_name");
  }
  if (issue.code === "V16") {
    return t(strings, "contribute.human_err_identity_source");
  }
  if (p.includes(".title")) {
    return `${stepPrefix}${t(strings, "contribute.human_err_step_title")}`;
  }
  if (p.includes(".account")) {
    return `${stepPrefix}${t(strings, "contribute.human_err_account")}`;
  }
  if (p.includes(".published")) {
    return `${stepPrefix}${t(strings, "contribute.human_err_published")}`;
  }
  if (p.includes("sources") && p.includes(".url")) {
    return `${stepPrefix}${t(strings, "contribute.human_err_source_url")}`;
  }
  if (p.includes("sources") && p.includes(".retrieved")) {
    return `${stepPrefix}${t(strings, "contribute.human_err_source_date")}`;
  }
  if (p.endsWith(".url") || p.includes(".url")) {
    return `${stepPrefix}${t(strings, "contribute.human_err_step_url")}`;
  }
  if (p.startsWith("claims") && p.includes(".text")) {
    return t(strings, "contribute.human_err_claim_text");
  }
  if (issue.code === "V12") {
    return tf(strings, "contribute.human_err_date_order", issue.params, issue.message);
  }
  if (issue.code === "V13") {
    return t(strings, "contribute.human_err_cycle");
  }
  if (issue.code === "V18") {
    return tf(strings, "validation.V18", issue.params, issue.message);
  }

  return `${stepPrefix}${tf(
    strings,
    `validation.${issue.code}`,
    { ...issue.params, locale: config.default_locale },
    issue.message
  )}`;
}

export function buildHumanValidationDiagnostics(
  issues: ValidationIssue[],
  config: AppConfig,
  strings: Record<string, string>
): HumanDiagnostic[] {
  const seen = new Set<string>();
  const diagnostics: HumanDiagnostic[] = [];
  for (const issue of issues) {
    const step = issueStep(issue.path);
    const message = mapIssueToPlainMessage(issue, config, strings);
    const dedupeKey = `${step}:${message}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    diagnostics.push({
      step,
      code: issue.code,
      path: issue.path,
      message,
    });
  }
  return diagnostics;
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
