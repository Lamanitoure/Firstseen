import type { ExportedTrendPayload } from "../../../core/export";
import type { ContributionMode, SignalRecord } from "../../../submissions/types";
import type { AppConfig } from "../../types";
import { resolvePlatformForUrlInput } from "../../utils/platformMeta";
import { createEmptyStep, nextSequentialId, slugifyTrendName, todayIso } from "./draftFactories";
import type { ClaimDraft, ContentDraft, CreatorDraft, HydratedContributeDraft } from "./draftTypes";
import { parseApproxPublishedDate } from "./draftWorkflow";

export function hydrateDraftFromTrend(
  payload: ExportedTrendPayload,
  mode: ContributionMode,
  config: AppConfig
): HydratedContributeDraft {
  const creators: CreatorDraft[] = payload.creators.map((creator) => ({
    id: creator.id, display: creator.display, ref: creator.ref ?? "", identity_source: creator.identity_source ?? "",
  }));
  const contents: ContentDraft[] = payload.contents.map((step) => ({
    id: step.id, title: { ...step.title }, description: step.description ? { ...step.description } : {},
    platform: step.platform, account: step.account, creator: step.creator, published: step.published,
    date_precision: step.date_precision, country: step.country ?? "",
    country_meaning: step.country_meaning ?? config.taxonomy.country_meaning[0]?.id ?? "documented_in",
    url: step.url, availability: step.availability, archive_url: step.archive_url ?? "",
    mediaType: step.media?.type ?? "none", mediaVideoUrl: step.media?.video_url ?? "",
    mediaEmbedUrl: step.media?.embed_url ?? "",
    mediaPlatformThumbnailUrl:
      step.media?.visual?.platform_thumbnail_url ?? step.media?.thumbnail_url ?? "",
    mediaIllustrationUrl: step.media?.visual?.illustration_url ?? "",
    mediaVisualPreference: step.media?.visual?.preferred ?? "platform_thumbnail",
    mediaDurationSec: typeof step.media?.duration_sec === "number" ? String(step.media.duration_sec) : "",
    derives_from: step.derives_from.map((item) => ({ id: item.id, type: item.type })),
    certainty: step.certainty,
    sources: step.sources.map((source) => ({
      url: source.url, title: source.title ?? "", publisher: source.publisher ?? "",
      kind: source.kind ?? config.taxonomy.source_kinds[0]?.id ?? "press", retrieved: source.retrieved,
    })),
  }));
  const claims: ClaimDraft[] = payload.claims.map((claim) => ({
    id: claim.id, by: claim.by, text: { ...claim.text }, certainty: claim.certainty,
    contradicted_by: [...claim.contradicted_by],
    sources: claim.sources.map((source) => ({
      url: source.url, title: source.title ?? "", publisher: source.publisher ?? "",
      kind: source.kind ?? config.taxonomy.source_kinds[0]?.id ?? "press", retrieved: source.retrieved,
    })),
  }));

  let focusedStepIndex: number | null = null;
  if (mode === "earlier_trace") {
    const id = nextSequentialId("c", contents.map((content) => content.id));
    const index = Number.parseInt(id.slice(1), 10) || contents.length + 1;
    const step = createEmptyStep(index, creators[0]?.id ?? "p1", config);
    step.id = id;
    step.certainty = config.taxonomy.certainty_levels[1]?.id ?? "probable";
    contents.unshift(step);
    focusedStepIndex = 0;
  }

  return {
    trendId: payload.id, kind: payload.kind, names: { ...payload.names },
    nameOriginLocale: payload.name_origin_locale, aliasesRaw: payload.aliases.join(", "),
    motifsRaw: payload.motifs.join(", "), summaries: { ...payload.summary },
    creators: creators.length > 0 ? creators : [{ id: "p1", display: "", ref: "", identity_source: "" }],
    contents, claims, focusedStepIndex,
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
  const { published, datePrecision } = parseApproxPublishedDate(signal.publishedApprox);
  const locale = signal.locale || config.default_locale;
  const platform = resolvePlatformForUrlInput(
    signal.evidenceUrl,
    signal.platform || config.platforms[0]?.id || "tiktok",
    config.platforms
  );
  const sourceKind = config.taxonomy.source_kinds.find((item) => item.id === "platform_post")?.id
    ?? config.taxonomy.source_kinds[0]?.id ?? "press";

  if (signal.mode === "earlier_trace" && existingTrend) {
    const draft = hydrateDraftFromTrend(existingTrend, "earlier_trace", config);
    const step = draft.contents[0];
    if (step) {
      step.title = { ...step.title, ...(signal.trendTitle ? { [locale]: signal.trendTitle } : {}) };
      step.platform = platform;
      step.url = signal.evidenceUrl;
      step.published = published;
      step.date_precision = datePrecision;
      step.country = signal.country ?? "";
      step.sources = [{ url: signal.evidenceUrl, title: signal.trendTitle || "", publisher: "", kind: sourceKind, retrieved: todayIso() }];
    }
    return { mode: "earlier_trace", targetTrendId: existingTrend.id, sourceSignalId: signal.id, contributorNote: signal.note, draft };
  }

  const step = createEmptyStep(1, "p1", config, signal.evidenceUrl);
  step.platform = platform;
  step.published = published;
  step.date_precision = published ? datePrecision : "day";
  step.country = signal.country ?? "";
  step.title = signal.trendTitle ? { [locale]: signal.trendTitle } : {};
  step.sources = [{ url: signal.evidenceUrl, title: signal.trendTitle || "", publisher: "", kind: sourceKind, retrieved: todayIso() }];
  return {
    mode: "new", sourceSignalId: signal.id, contributorNote: signal.note,
    draft: {
      trendId: slugifyTrendName(signal.trendTitle, existingTrendIds),
      kind: config.taxonomy.kinds[0]?.id ?? "dance",
      names: signal.trendTitle ? { [locale]: signal.trendTitle } : {}, nameOriginLocale: locale,
      aliasesRaw: "", motifsRaw: "", summaries: signal.note ? { [locale]: signal.note } : {},
      creators: [{ id: "p1", display: "", ref: "", identity_source: "" }], contents: [step], claims: [], focusedStepIndex: 0,
    },
  };
}
