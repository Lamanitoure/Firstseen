import React, { useMemo, useState } from "react";
import { dump as dumpYaml } from "js-yaml";
import { Check, Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
import { getLanguageName } from "../../core/iso";
import { validateTrendObject } from "../../core/validator";
import { t, tf } from "../i18n";
import type { AppConfig } from "../types";

interface ContributeBuilderProps {
  lang: string;
  locales: string[];
  config: AppConfig;
  strings: Record<string, string>;
}

interface CreatorDraft {
  id: string;
  display: string;
  ref: string;
  identity_source: string;
}

interface DerivationDraft {
  id: string;
  type: string;
}

interface SourceDraft {
  url: string;
  title: string;
  publisher: string;
  kind: string;
  retrieved: string;
}

interface ContentDraft {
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

interface ClaimDraft {
  id: string;
  by: string;
  text: Record<string, string>;
  certainty: string;
  contradicted_by: string[];
  sources: SourceDraft[];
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
    if (trimmed) {
      out[code] = trimmed;
    }
  }
  return out;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function createEmptySource(config: AppConfig): SourceDraft {
  return {
    url: "",
    title: "",
    publisher: "",
    kind: config.taxonomy.source_kinds[0]?.id ?? "press",
    retrieved: todayIso(),
  };
}

function createEmptyStep(
  index: number,
  creatorId: string,
  config: AppConfig
): ContentDraft {
  return {
    id: `c${index}`,
    title: {},
    description: {},
    platform: config.platforms[0]?.id ?? "tiktok",
    account: "",
    creator: creatorId,
    published: todayIso(),
    date_precision: config.taxonomy.date_precision[0]?.id ?? "day",
    country: "",
    country_meaning: config.taxonomy.country_meaning[0]?.id ?? "documented_in",
    url: "",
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

export const ContributeBuilder: React.FC<ContributeBuilderProps> = ({
  lang,
  locales,
  config,
  strings,
}) => {
  const orderedLocales = useMemo(() => {
    const rest = locales.filter((code) => code !== config.default_locale);
    return Array.from(new Set([config.default_locale, ...rest]));
  }, [locales, config.default_locale]);

  const [trendId, setTrendId] = useState("new-trend-id");
  const [kind, setKind] = useState(config.taxonomy.kinds[0]?.id ?? "");
  const [names, setNames] = useState<Record<string, string>>({});
  const [aliasesRaw, setAliasesRaw] = useState("");
  const [motifsRaw, setMotifsRaw] = useState("");
  const [summaries, setSummaries] = useState<Record<string, string>>({});

  const [creators, setCreators] = useState<CreatorDraft[]>([
    { id: "p1", display: "", ref: "", identity_source: "" },
  ]);
  const [contents, setContents] = useState<ContentDraft[]>(() => [
    createEmptyStep(1, "p1", config),
  ]);
  const [claims, setClaims] = useState<ClaimDraft[]>([]);
  const [copied, setCopied] = useState(false);

  const candidateObject = useMemo(() => {
    const localizedNames = buildLocalizedRecord(names, config.default_locale, true);
    const localizedSummary = buildLocalizedRecord(summaries, config.default_locale, true);
    const aliases = aliasesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const motifs = motifsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const serializedCreators = creators.map((cr) => {
      const out: Record<string, unknown> = {
        id: cr.id.trim(),
        display: cr.display.trim(),
      };
      if (cr.ref.trim()) out.ref = cr.ref.trim();
      if (cr.identity_source.trim()) out.identity_source = cr.identity_source.trim();
      return out;
    });

    const serializedContents = contents.map((step) => {
      const countryCode = step.country.trim().toUpperCase();
      const title = buildLocalizedRecord(step.title, config.default_locale, true);
      const description = buildLocalizedRecord(
        step.description,
        config.default_locale,
        false
      );

      const out: Record<string, unknown> = {
        id: step.id.trim(),
        title,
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

      if (step.archive_url.trim()) {
        out.archive_url = step.archive_url.trim();
      }

      if (step.mediaType !== "none") {
        const media: Record<string, unknown> = { type: step.mediaType };
        if (step.mediaVideoUrl.trim()) media.video_url = step.mediaVideoUrl.trim();
        if (step.mediaEmbedUrl.trim()) media.embed_url = step.mediaEmbedUrl.trim();
        if (step.mediaThumbnailUrl.trim()) {
          media.thumbnail_url = step.mediaThumbnailUrl.trim();
        }
        const dur = Number.parseInt(step.mediaDurationSec.trim(), 10);
        if (Number.isFinite(dur) && dur > 0) {
          media.duration_sec = dur;
        }
        out.media = media;
      }

      out.derives_from = step.derives_from
        .filter((d) => d.id.trim().length > 0)
        .map((d) => ({ id: d.id.trim(), type: d.type }));
      out.certainty = step.certainty;
      out.sources = serializeSources(step.sources);

      return out;
    });

    const serializedClaims = claims.map((cl) => ({
      id: cl.id.trim(),
      by: cl.by,
      text: buildLocalizedRecord(cl.text, config.default_locale, true),
      sources: serializeSources(cl.sources),
      contradicted_by: cl.contradicted_by,
      certainty: cl.certainty,
    }));

    return {
      id: trendId.trim(),
      kind,
      names: localizedNames,
      aliases,
      motifs,
      summary: localizedSummary,
      creators: serializedCreators,
      contents: serializedContents,
      claims: serializedClaims,
    };
  }, [
    trendId,
    kind,
    names,
    aliasesRaw,
    motifsRaw,
    summaries,
    creators,
    contents,
    claims,
    config.default_locale,
  ]);

  const validation = useMemo(
    () => validateTrendObject(candidateObject, config),
    [candidateObject, config]
  );

  const yamlOutput = useMemo(
    () => dumpYaml(candidateObject, { lineWidth: 100, noRefs: true }),
    [candidateObject]
  );

  const issueHref = useMemo(() => {
    if (!config.repo_url) return null;
    const defaultName = (names[config.default_locale] ?? "").trim() || trendId.trim();
    const title = encodeURIComponent(`[Trend] ${defaultName}`);
    const body = encodeURIComponent(`\`\`\`yaml\n${yamlOutput}\`\`\``);
    return `${config.repo_url.replace(/\/+$/, "")}/issues/new?title=${title}&body=${body}`;
  }, [config.repo_url, config.default_locale, names, trendId, yamlOutput]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const localeTag = (code: string) =>
    code === config.default_locale
      ? t(strings, "contribute.required_tag")
      : t(strings, "contribute.optional_tag");

  const addCreator = () => {
    const nextNum = creators.length + 1;
    let candidateId = `p${nextNum}`;
    const existing = new Set(creators.map((c) => c.id));
    let n = nextNum;
    while (existing.has(candidateId)) {
      n += 1;
      candidateId = `p${n}`;
    }
    setCreators((prev) => [
      ...prev,
      { id: candidateId, display: "", ref: "", identity_source: "" },
    ]);
  };

  const updateCreator = (index: number, patch: Partial<CreatorDraft>) => {
    setCreators((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeCreator = (index: number) => {
    setCreators((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const addStep = () => {
    const existing = new Set(contents.map((c) => c.id));
    let n = contents.length + 1;
    let candidateId = `c${n}`;
    while (existing.has(candidateId)) {
      n += 1;
      candidateId = `c${n}`;
    }
    const defaultCreator = creators[0]?.id ?? "p1";
    setContents((prev) => [...prev, createEmptyStep(n, defaultCreator, config)]);
  };

  const updateStep = (index: number, patch: Partial<ContentDraft>) => {
    setContents((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeStep = (index: number) => {
    setContents((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const addClaim = () => {
    const existing = new Set(claims.map((c) => c.id));
    let n = claims.length + 1;
    let candidateId = `k${n}`;
    while (existing.has(candidateId)) {
      n += 1;
      candidateId = `k${n}`;
    }
    setClaims((prev) => [
      ...prev,
      {
        id: candidateId,
        by: creators[0]?.id ?? "p1",
        text: {},
        certainty: config.taxonomy.certainty_levels[1]?.id ?? "probable",
        contradicted_by: [],
        sources: [createEmptySource(config)],
      },
    ]);
  };

  const updateClaim = (index: number, patch: Partial<ClaimDraft>) => {
    setClaims((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeClaim = (index: number) => {
    setClaims((prev) => prev.filter((_, idx) => idx !== index));
  };

  const stepIds = contents.map((c) => c.id).filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-ink">
          {t(strings, "contribute.title")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
          {t(strings, "contribute.subtitle")}
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        {/* Form Inputs */}
        <form
          onSubmit={(e) => e.preventDefault()}
          className="min-w-0 space-y-8 lg:col-span-7"
        >
          {/* Section 1: Trend Overview */}
          <section className="space-y-5 border border-hairline bg-white p-6">
            <h2 className="border-b border-hairline pb-3 font-display text-xl font-semibold text-ink">
              {t(strings, "contribute.section_trend")}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-ink">
                {t(strings, "contribute.trend_id")}
                <input
                  type="text"
                  value={trendId}
                  onChange={(e) => setTrendId(e.target.value)}
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </label>

              <label className="block text-xs font-medium text-ink">
                {t(strings, "contribute.kind")}
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                >
                  {config.taxonomy.kinds.map((k) => (
                    <option key={k.id} value={k.id}>
                      {t(strings, `kind.${k.id}`, k.id)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {orderedLocales.map((code) => (
                <label key={`name-${code}`} className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.trend_name")} — {getLanguageName(code, lang)} (
                  {localeTag(code)})
                  <input
                    type="text"
                    value={names[code] ?? ""}
                    onChange={(e) =>
                      setNames((prev) => ({ ...prev, [code]: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                  />
                </label>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-ink">
                {t(strings, "contribute.aliases")}
                <input
                  type="text"
                  value={aliasesRaw}
                  onChange={(e) => setAliasesRaw(e.target.value)}
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </label>

              <label className="block text-xs font-medium text-ink">
                {t(strings, "contribute.motifs")}
                <input
                  type="text"
                  value={motifsRaw}
                  onChange={(e) => setMotifsRaw(e.target.value)}
                  placeholder="sound:motif-id"
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {orderedLocales.map((code) => (
                <label key={`summary-${code}`} className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.summary")} — {getLanguageName(code, lang)} (
                  {localeTag(code)})
                  <textarea
                    rows={2}
                    value={summaries[code] ?? ""}
                    onChange={(e) =>
                      setSummaries((prev) => ({ ...prev, [code]: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Section 2: Creators & Identity Verification */}
          <section className="space-y-4 border border-hairline bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
              <h2 className="font-display text-xl font-semibold text-ink">
                {t(strings, "contribute.section_creators")}
              </h2>
              <button
                type="button"
                onClick={addCreator}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(strings, "contribute.add_creator")}</span>
              </button>
            </div>

            <div className="space-y-4">
              {creators.map((creator, idx) => (
                <div
                  key={`creator-row-${idx}`}
                  className="space-y-3 border border-hairline bg-paper/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-lapis">
                      {creator.id || `p${idx + 1}`}
                    </span>
                    {creators.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeCreator(idx)}
                        aria-label={`${t(strings, "contribute.remove")} ${creator.id}`}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs text-ochre hover:underline"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>{t(strings, "contribute.remove")}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-ink">
                      {t(strings, "contribute.creator_id")}
                      <input
                        type="text"
                        value={creator.id}
                        onChange={(e) => updateCreator(idx, { id: e.target.value })}
                        className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-medium text-ink">
                      {t(strings, "contribute.creator_name")}
                      <input
                        type="text"
                        value={creator.display}
                        onChange={(e) => updateCreator(idx, { display: e.target.value })}
                        className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-ink">
                      {t(strings, "contribute.creator_ref")}
                      <input
                        type="text"
                        value={creator.ref}
                        onChange={(e) => updateCreator(idx, { ref: e.target.value })}
                        placeholder="creator:handle"
                        className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-medium text-ink">
                      {t(strings, "contribute.identity_source")}
                      <input
                        type="url"
                        value={creator.identity_source}
                        onChange={(e) =>
                          updateCreator(idx, { identity_source: e.target.value })
                        }
                        placeholder="https://"
                        className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: Chronological Steps & DAG */}
          <section className="space-y-4 border border-hairline bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
              <h2 className="font-display text-xl font-semibold text-ink">
                {t(strings, "contribute.section_steps")}
              </h2>
              <button
                type="button"
                onClick={addStep}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(strings, "contribute.add_step")}</span>
              </button>
            </div>

            <div className="space-y-6">
              {contents.map((step, sIdx) => {
                const candidateParents = stepIds.filter((id) => id !== step.id);

                return (
                  <div
                    key={`step-card-${sIdx}`}
                    className="space-y-4 border border-hairline bg-paper/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2">
                      <span className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-forest">
                        {step.id || `c${sIdx + 1}`}
                      </span>
                      {contents.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(sIdx)}
                          aria-label={`${t(strings, "contribute.remove")} ${step.id}`}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs text-ochre hover:underline"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>{t(strings, "contribute.remove")}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.step_id")}
                        <input
                          type="text"
                          value={step.id}
                          onChange={(e) => updateStep(sIdx, { id: e.target.value })}
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.step_creator")}
                        <select
                          value={step.creator}
                          onChange={(e) => updateStep(sIdx, { creator: e.target.value })}
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                        >
                          {creators.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.display ? `${c.display} (${c.id})` : c.id}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.certainty")}
                        <select
                          value={step.certainty}
                          onChange={(e) => updateStep(sIdx, { certainty: e.target.value })}
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                        >
                          {config.taxonomy.certainty_levels.map((c) => (
                            <option key={c.id} value={c.id}>
                              {t(strings, `certainty.${c.id}`, c.id)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Titles & Descriptions per locale */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {orderedLocales.map((code) => (
                        <label
                          key={`step-${sIdx}-title-${code}`}
                          className="block text-xs font-medium text-ink"
                        >
                          {t(strings, "contribute.step_title")} —{" "}
                          {getLanguageName(code, lang)} ({localeTag(code)})
                          <input
                            type="text"
                            value={step.title[code] ?? ""}
                            onChange={(e) =>
                              updateStep(sIdx, {
                                title: { ...step.title, [code]: e.target.value },
                              })
                            }
                            className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {orderedLocales.map((code) => (
                        <label
                          key={`step-${sIdx}-desc-${code}`}
                          className="block text-xs font-medium text-ink"
                        >
                          {t(strings, "contribute.step_description")} —{" "}
                          {getLanguageName(code, lang)}
                          <textarea
                            rows={2}
                            value={step.description[code] ?? ""}
                            onChange={(e) =>
                              updateStep(sIdx, {
                                description: {
                                  ...step.description,
                                  [code]: e.target.value,
                                },
                              })
                            }
                            className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.platform")}
                        <select
                          value={step.platform}
                          onChange={(e) => updateStep(sIdx, { platform: e.target.value })}
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                        >
                          {config.platforms.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.account")}
                        <input
                          type="text"
                          value={step.account}
                          onChange={(e) => updateStep(sIdx, { account: e.target.value })}
                          placeholder="@handle"
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.published")}
                        <input
                          type="text"
                          value={step.published}
                          onChange={(e) => updateStep(sIdx, { published: e.target.value })}
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.date_precision")}
                        <select
                          value={step.date_precision}
                          onChange={(e) =>
                            updateStep(sIdx, { date_precision: e.target.value })
                          }
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                        >
                          {config.taxonomy.date_precision.map((dp) => (
                            <option key={dp.id} value={dp.id}>
                              {t(strings, `date_precision.${dp.id}`, dp.id)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.country")}
                        <input
                          type="text"
                          maxLength={2}
                          value={step.country}
                          onChange={(e) =>
                            updateStep(sIdx, { country: e.target.value.toUpperCase() })
                          }
                          placeholder="US"
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm uppercase text-ink focus:border-lapis focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.country_meaning")}
                        <select
                          value={step.country_meaning}
                          disabled={!step.country.trim()}
                          onChange={(e) =>
                            updateStep(sIdx, { country_meaning: e.target.value })
                          }
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none disabled:opacity-50"
                        >
                          {config.taxonomy.country_meaning.map((cm) => (
                            <option key={cm.id} value={cm.id}>
                              {t(strings, `country_meaning.${cm.id}`, cm.id)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.availability")}
                        <select
                          value={step.availability}
                          onChange={(e) =>
                            updateStep(sIdx, { availability: e.target.value })
                          }
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                        >
                          {config.taxonomy.availability_statuses.map((a) => (
                            <option key={a.id} value={a.id}>
                              {t(strings, `availability.${a.id}`, a.id)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.url")}
                        <input
                          type="url"
                          value={step.url}
                          onChange={(e) => updateStep(sIdx, { url: e.target.value })}
                          placeholder="https://"
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                        />
                      </label>
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.archive_url")}
                        <input
                          type="url"
                          value={step.archive_url}
                          onChange={(e) =>
                            updateStep(sIdx, { archive_url: e.target.value })
                          }
                          placeholder="https://"
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                        />
                      </label>
                    </div>

                    {/* Media Metadata */}
                    <div className="space-y-3 border-t border-hairline pt-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block text-xs font-medium text-ink">
                          {t(strings, "contribute.media_type")}
                          <select
                            value={step.mediaType}
                            onChange={(e) =>
                              updateStep(sIdx, {
                                mediaType: e.target.value as ContentDraft["mediaType"],
                              })
                            }
                            className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
                          >
                            <option value="none">
                              {t(strings, "contribute.media_none")}
                            </option>
                            <option value="video">{t(strings, "media.type.video")}</option>
                            <option value="audio">{t(strings, "media.type.audio")}</option>
                            <option value="image">{t(strings, "media.type.image")}</option>
                            <option value="embed">{t(strings, "media.type.embed")}</option>
                          </select>
                        </label>

                        {step.mediaType !== "none" && (
                          <label className="block text-xs font-medium text-ink">
                            {t(strings, "contribute.media_duration")}
                            <input
                              type="number"
                              min={1}
                              value={step.mediaDurationSec}
                              onChange={(e) =>
                                updateStep(sIdx, { mediaDurationSec: e.target.value })
                              }
                              className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                            />
                          </label>
                        )}
                      </div>

                      {step.mediaType !== "none" && (
                        <div className="grid gap-3 sm:grid-cols-3">
                          <label className="block text-xs font-medium text-ink">
                            {t(strings, "contribute.media_video_url")}
                            <input
                              type="url"
                              value={step.mediaVideoUrl}
                              onChange={(e) =>
                                updateStep(sIdx, { mediaVideoUrl: e.target.value })
                              }
                              placeholder="https://"
                              className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                            />
                          </label>
                          <label className="block text-xs font-medium text-ink">
                            {t(strings, "contribute.media_embed_url")}
                            <input
                              type="url"
                              value={step.mediaEmbedUrl}
                              onChange={(e) =>
                                updateStep(sIdx, { mediaEmbedUrl: e.target.value })
                              }
                              placeholder="https://"
                              className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                            />
                          </label>
                          <label className="block text-xs font-medium text-ink">
                            {t(strings, "contribute.media_thumbnail_url")}
                            <input
                              type="url"
                              value={step.mediaThumbnailUrl}
                              onChange={(e) =>
                                updateStep(sIdx, { mediaThumbnailUrl: e.target.value })
                              }
                              placeholder="https://"
                              className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Derives From DAG Edges */}
                    <div className="space-y-2 border-t border-hairline pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">
                          {t(strings, "contribute.derives_from")}
                        </span>
                        {candidateParents.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateStep(sIdx, {
                                derives_from: [
                                  ...step.derives_from,
                                  {
                                    id: candidateParents[0],
                                    type: config.taxonomy.derive_types[0]?.id ?? "copy",
                                  },
                                ],
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 border border-hairline bg-white px-2.5 py-1 text-xs font-medium text-ink hover:border-ink"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            <span>{t(strings, "contribute.add_derivation")}</span>
                          </button>
                        )}
                      </div>

                      {step.derives_from.map((edge, eIdx) => (
                        <div
                          key={`step-${sIdx}-edge-${eIdx}`}
                          className="grid items-end gap-2 sm:grid-cols-12"
                        >
                          <label className="block text-xs font-medium text-ink sm:col-span-5">
                            {t(strings, "contribute.parent_step")}
                            <select
                              value={edge.id}
                              onChange={(e) => {
                                const next = step.derives_from.map((d, i) =>
                                  i === eIdx ? { ...d, id: e.target.value } : d
                                );
                                updateStep(sIdx, { derives_from: next });
                              }}
                              className="mt-1 w-full border border-hairline bg-white px-2.5 py-1.5 font-mono-tabular text-xs text-ink"
                            >
                              {candidateParents.map((pid) => (
                                <option key={pid} value={pid}>
                                  {pid}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block text-xs font-medium text-ink sm:col-span-5">
                            {t(strings, "contribute.derive_type")}
                            <select
                              value={edge.type}
                              onChange={(e) => {
                                const next = step.derives_from.map((d, i) =>
                                  i === eIdx ? { ...d, type: e.target.value } : d
                                );
                                updateStep(sIdx, { derives_from: next });
                              }}
                              className="mt-1 w-full border border-hairline bg-white px-2.5 py-1.5 text-xs text-ink"
                            >
                              {config.taxonomy.derive_types.map((dt) => (
                                <option key={dt.id} value={dt.id}>
                                  {t(strings, `derive.${dt.id}`, dt.id)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="sm:col-span-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateStep(sIdx, {
                                  derives_from: step.derives_from.filter(
                                    (_, i) => i !== eIdx
                                  ),
                                })
                              }
                              aria-label={`${t(strings, "contribute.remove")} ${step.id} -> ${edge.id}`}
                              className="w-full cursor-pointer border border-hairline bg-white px-2 py-1.5 text-xs text-ochre hover:border-ochre"
                            >
                              {t(strings, "contribute.remove")}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Multi-Source List */}
                    <div className="space-y-3 border-t border-hairline pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">
                          {t(strings, "contribute.sources")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateStep(sIdx, {
                              sources: [...step.sources, createEmptySource(config)],
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 border border-hairline bg-white px-2.5 py-1 text-xs font-medium text-ink hover:border-ink"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          <span>{t(strings, "contribute.add_source")}</span>
                        </button>
                      </div>

                      {step.sources.map((src, srcIdx) => (
                        <div
                          key={`step-${sIdx}-src-${srcIdx}`}
                          className="space-y-2 border border-hairline bg-white p-3"
                        >
                          <div className="grid gap-2 sm:grid-cols-2">
                            <label className="block text-xs font-medium text-ink">
                              {t(strings, "contribute.source_url")}
                              <input
                                type="url"
                                value={src.url}
                                onChange={(e) => {
                                  const next = step.sources.map((s, i) =>
                                    i === srcIdx ? { ...s, url: e.target.value } : s
                                  );
                                  updateStep(sIdx, { sources: next });
                                }}
                                placeholder="https://"
                                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 font-mono-tabular text-xs text-ink"
                              />
                            </label>
                            <label className="block text-xs font-medium text-ink">
                              {t(strings, "contribute.source_title")}
                              <input
                                type="text"
                                value={src.title}
                                onChange={(e) => {
                                  const next = step.sources.map((s, i) =>
                                    i === srcIdx ? { ...s, title: e.target.value } : s
                                  );
                                  updateStep(sIdx, { sources: next });
                                }}
                                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ink"
                              />
                            </label>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-3">
                            <label className="block text-xs font-medium text-ink">
                              {t(strings, "contribute.source_publisher")}
                              <input
                                type="text"
                                value={src.publisher}
                                onChange={(e) => {
                                  const next = step.sources.map((s, i) =>
                                    i === srcIdx ? { ...s, publisher: e.target.value } : s
                                  );
                                  updateStep(sIdx, { sources: next });
                                }}
                                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ink"
                              />
                            </label>
                            <label className="block text-xs font-medium text-ink">
                              {t(strings, "contribute.source_kind")}
                              <select
                                value={src.kind}
                                onChange={(e) => {
                                  const next = step.sources.map((s, i) =>
                                    i === srcIdx ? { ...s, kind: e.target.value } : s
                                  );
                                  updateStep(sIdx, { sources: next });
                                }}
                                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ink"
                              >
                                {config.taxonomy.source_kinds.map((sk) => (
                                  <option key={sk.id} value={sk.id}>
                                    {t(strings, `source_kind.${sk.id}`, sk.id)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block text-xs font-medium text-ink">
                              {t(strings, "contribute.source_retrieved")}
                              <input
                                type="text"
                                value={src.retrieved}
                                onChange={(e) => {
                                  const next = step.sources.map((s, i) =>
                                    i === srcIdx ? { ...s, retrieved: e.target.value } : s
                                  );
                                  updateStep(sIdx, { sources: next });
                                }}
                                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 font-mono-tabular text-xs text-ink"
                              />
                            </label>
                          </div>

                          {step.sources.length > 1 && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() =>
                                  updateStep(sIdx, {
                                    sources: step.sources.filter((_, i) => i !== srcIdx),
                                  })
                                }
                                aria-label={`${t(strings, "contribute.remove")} ${step.id} source ${srcIdx + 1}`}
                                className="cursor-pointer text-xs text-ochre hover:underline"
                              >
                                {t(strings, "contribute.remove")}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 4: Competing Origin Claims */}
          <section className="space-y-4 border border-hairline bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
              <h2 className="font-display text-xl font-semibold text-ink">
                {t(strings, "contribute.section_claims")}
              </h2>
              <button
                type="button"
                onClick={addClaim}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(strings, "contribute.add_claim")}</span>
              </button>
            </div>

            {claims.length > 0 && (
              <div className="space-y-4">
                {claims.map((claim, cIdx) => (
                  <div
                    key={`claim-card-${cIdx}`}
                    className="space-y-3 border border-hairline bg-paper/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-ochre">
                        {claim.id || `k${cIdx + 1}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeClaim(cIdx)}
                        aria-label={`${t(strings, "contribute.remove")} ${claim.id}`}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs text-ochre hover:underline"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>{t(strings, "contribute.remove")}</span>
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.claim_id")}
                        <input
                          type="text"
                          value={claim.id}
                          onChange={(e) => updateClaim(cIdx, { id: e.target.value })}
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 font-mono-tabular text-sm text-ink"
                        />
                      </label>
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.claim_by")}
                        <select
                          value={claim.by}
                          onChange={(e) => updateClaim(cIdx, { by: e.target.value })}
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink"
                        >
                          {creators.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.display ? `${c.display} (${c.id})` : c.id}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-medium text-ink">
                        {t(strings, "contribute.certainty")}
                        <select
                          value={claim.certainty}
                          onChange={(e) =>
                            updateClaim(cIdx, { certainty: e.target.value })
                          }
                          className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink"
                        >
                          {config.taxonomy.certainty_levels.map((c) => (
                            <option key={c.id} value={c.id}>
                              {t(strings, `certainty.${c.id}`, c.id)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {orderedLocales.map((code) => (
                        <label
                          key={`claim-${cIdx}-text-${code}`}
                          className="block text-xs font-medium text-ink"
                        >
                          {t(strings, "contribute.claim_text")} —{" "}
                          {getLanguageName(code, lang)} ({localeTag(code)})
                          <textarea
                            rows={2}
                            value={claim.text[code] ?? ""}
                            onChange={(e) =>
                              updateClaim(cIdx, {
                                text: { ...claim.text, [code]: e.target.value },
                              })
                            }
                            className="mt-1 w-full border border-hairline bg-white px-3 py-1.5 text-sm text-ink"
                          />
                        </label>
                      ))}
                    </div>

                    {stepIds.length > 0 && (
                      <div>
                        <span className="block text-xs font-medium text-ink">
                          {t(strings, "contribute.contradicted_by")}
                        </span>
                        <div className="mt-1.5 flex flex-wrap gap-3">
                          {stepIds.map((sid) => {
                            const checked = claim.contradicted_by.includes(sid);
                            return (
                              <label
                                key={`claim-${cIdx}-contra-${sid}`}
                                className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-white px-2.5 py-1 font-mono-tabular text-xs text-ink"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const next = e.target.checked
                                      ? [...claim.contradicted_by, sid]
                                      : claim.contradicted_by.filter((x) => x !== sid);
                                    updateClaim(cIdx, { contradicted_by: next });
                                  }}
                                />
                                <span>{sid}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Claim Sources */}
                    <div className="space-y-2 border-t border-hairline pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-ink">
                          {t(strings, "contribute.sources")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateClaim(cIdx, {
                              sources: [...claim.sources, createEmptySource(config)],
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 border border-hairline bg-white px-2 py-1 text-xs font-medium text-ink"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          <span>{t(strings, "contribute.add_source")}</span>
                        </button>
                      </div>

                      {claim.sources.map((src, srcIdx) => (
                        <div
                          key={`claim-${cIdx}-src-${srcIdx}`}
                          className="grid gap-2 border border-hairline bg-white p-2.5 sm:grid-cols-3"
                        >
                          <label className="block text-xs font-medium text-ink sm:col-span-2">
                            {t(strings, "contribute.source_url")}
                            <input
                              type="url"
                              value={src.url}
                              onChange={(e) => {
                                const next = claim.sources.map((s, i) =>
                                  i === srcIdx ? { ...s, url: e.target.value } : s
                                );
                                updateClaim(cIdx, { sources: next });
                              }}
                              placeholder="https://"
                              className="mt-1 w-full border border-hairline bg-paper px-2 py-1 font-mono-tabular text-xs text-ink"
                            />
                          </label>
                          <label className="block text-xs font-medium text-ink">
                            {t(strings, "contribute.source_retrieved")}
                            <input
                              type="text"
                              value={src.retrieved}
                              onChange={(e) => {
                                const next = claim.sources.map((s, i) =>
                                  i === srcIdx ? { ...s, retrieved: e.target.value } : s
                                );
                                updateClaim(cIdx, { sources: next });
                              }}
                              className="mt-1 w-full border border-hairline bg-paper px-2 py-1 font-mono-tabular text-xs text-ink"
                            />
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </form>

        {/* Live Validation + YAML Export */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
          <div className="border border-hairline bg-stone-warm/60 p-5">
            {validation.valid ? (
              <p className="font-mono-tabular text-xs font-semibold text-forest">
                {t(strings, "contribute.validation_ok")}
              </p>
            ) : (
              <ul className="space-y-1.5 font-mono-tabular text-xs text-ochre">
                {validation.issues.map((issue, idx) => (
                  <li key={`${issue.code}-${idx}`}>
                    [{issue.code}] {issue.path || t(strings, "contribute.root_label")}:{" "}
                    {tf(strings, `validation.${issue.code}`, issue.params, issue.message)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-hairline bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-ink bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:border-lapis hover:bg-lapis"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {copied
                    ? t(strings, "contribute.copied")
                    : t(strings, "contribute.copy_yaml")}
                </span>
              </button>

              {issueHref && (
                <a
                  href={issueHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 border border-hairline px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
                >
                  <span>{t(strings, "contribute.open_issue")}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>

            <pre className="max-h-[520px] overflow-auto border border-hairline bg-paper p-3 font-mono-tabular text-xs leading-relaxed text-ink">
              {yamlOutput}
            </pre>
          </div>
        </aside>
      </div>
    </div>
  );
};
