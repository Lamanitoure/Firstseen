import { dump as dumpYaml } from "js-yaml";
import { todayIso } from "./draftFactories";
import type { ClaimDraft, ContentDraft, CreatorDraft, SourceDraft } from "./draftTypes";

function localize(values: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(values).map(([locale, value]) => [locale, value.trim()]).filter(([, value]) => Boolean(value)));
}

function serializeSources(sources: SourceDraft[]): Array<Record<string, unknown>> {
  return sources.filter((source) => source.url.trim()).map((source) => ({
    url: source.url.trim(), retrieved: source.retrieved.trim(),
    ...(source.title.trim() ? { title: source.title.trim() } : {}),
    ...(source.publisher.trim() ? { publisher: source.publisher.trim() } : {}),
    ...(source.kind ? { kind: source.kind } : {}),
  }));
}

function traceSources(sources: SourceDraft[], contentUrl: string): Array<Record<string, unknown>> {
  const supplemental = serializeSources(sources);
  if (supplemental.length > 0) return supplemental;
  const url = contentUrl.trim();
  return url ? [{ url, kind: "platform_post", retrieved: todayIso() }] : [];
}

export function buildCandidateTrendObject(input: {
  trendId: string; kind: string; names: Record<string, string>; nameOriginLocale: string;
  aliasesRaw: string; motifsRaw: string; summaries: Record<string, string>;
  creators: CreatorDraft[]; contents: ContentDraft[]; claims: ClaimDraft[]; defaultLocale: string;
}): Record<string, unknown> {
  const split = (raw: string) => raw.split(",").map((item) => item.trim()).filter(Boolean);
  return {
    id: input.trendId.trim(), kind: input.kind, names: localize(input.names),
    name_origin_locale: input.nameOriginLocale, aliases: split(input.aliasesRaw), motifs: split(input.motifsRaw), summary: localize(input.summaries),
    creators: input.creators.map((creator) => ({
      id: creator.id.trim(), display: creator.display.trim(),
      ...(creator.ref.trim() ? { ref: creator.ref.trim() } : {}),
      ...(creator.identity_source.trim() ? { identity_source: creator.identity_source.trim() } : {}),
    })),
    contents: input.contents.map((step) => {
      const country = step.country.trim().toUpperCase();
      const description = localize(step.description);
      const item: Record<string, unknown> = {
        id: step.id.trim(), title: localize(step.title), ...(Object.keys(description).length > 0 ? { description } : {}),
        platform: step.platform, account: step.account.trim(), creator: step.creator, published: step.published.trim(),
        date_precision: step.date_precision, country: country || null, country_meaning: country ? step.country_meaning : null,
        url: step.url.trim(), availability: step.availability,
      };
      if (step.archive_url.trim()) item.archive_url = step.archive_url.trim();
      if (step.mediaType !== "none") {
        const media: Record<string, unknown> = { type: step.mediaType };
        if (step.mediaVideoUrl.trim()) media.video_url = step.mediaVideoUrl.trim();
        if (step.mediaEmbedUrl.trim()) media.embed_url = step.mediaEmbedUrl.trim();
        const visual: Record<string, unknown> = {
          preferred: step.mediaVisualPreference,
        };
        if (step.mediaPlatformThumbnailUrl.trim()) {
          visual.platform_thumbnail_url = step.mediaPlatformThumbnailUrl.trim();
        }
        if (step.mediaIllustrationUrl.trim()) {
          visual.illustration_url = step.mediaIllustrationUrl.trim();
        }
        if (Object.keys(visual).length > 1 || step.mediaVisualPreference === "illustration") {
          media.visual = visual;
        }
        const duration = Number.parseInt(step.mediaDurationSec.trim(), 10);
        if (Number.isFinite(duration) && duration > 0) media.duration_sec = duration;
        item.media = media;
      }
      item.derives_from = step.derives_from.filter((derivation) => derivation.id.trim()).map((derivation) => ({ id: derivation.id.trim(), type: derivation.type }));
      item.certainty = step.certainty;
      item.sources = traceSources(step.sources, step.url);
      return item;
    }),
    claims: input.claims.map((claim) => ({ id: claim.id.trim(), by: claim.by, text: localize(claim.text), sources: serializeSources(claim.sources), contradicted_by: claim.contradicted_by, certainty: claim.certainty })),
  };
}

export function serializeTrendYaml(candidate: Record<string, unknown>): string {
  return dumpYaml(candidate, { lineWidth: 100, noRefs: true });
}
