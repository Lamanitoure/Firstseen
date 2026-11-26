import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, Share2 } from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../core/iso";
import { t } from "../i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  ExportedTrendPayload,
  RouteState,
} from "../types";
import { ConflictComparator } from "./ConflictComparator";
import { CypherExplorer, type StoryPresetKey } from "./CypherExplorer";
import { GeoDiffusionMap } from "./GeoDiffusionMap";
import { MediaFacade } from "./MediaFacade";
import { PropagationGraph } from "./PropagationGraph";
import { ShareModal } from "./ShareModal";

interface StoryViewProps {
  trendId: string;
  lang: string;
  config: AppConfig;
  indexData: ArchiveIndexPayload;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

type VisualizationTab = "timeline" | "graph" | "map";

export const StoryView: React.FC<StoryViewProps> = ({
  trendId,
  lang,
  config,
  indexData,
  strings,
  onNavigate,
}) => {
  const [trend, setTrend] = useState<ExportedTrendPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<VisualizationTab>("timeline");
  const [activeCountry, setActiveCountry] = useState<string | null>(null);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [syncedRule, setSyncedRule] = useState<StoryPresetKey | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setActiveCountry(null);
    setSelectedStepId(null);
    setSyncedRule(null);

    fetch(`/data/${encodeURIComponent(trendId)}.json`)
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json() as Promise<ExportedTrendPayload>;
      })
      .then((payload) => {
        if (!cancelled) {
          setTrend(payload);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTrend(null);
          setNotFound(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [trendId]);

  // Keep document title & Schema.org JSON-LD updated for active trend
  useEffect(() => {
    if (!trend) return;
    const title = pickLocalizedText(trend.names, lang, config.default_locale);
    const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
    const appName = t(strings, "app.name");
    const interpretation = t(
      strings,
      "policy.interpretation",
      trend.meta.interpretation
    );
    document.title = `${title} — ${appName}`;
    const pageUrl = `${window.location.origin}/${lang}/trend/${trend.id}/`;

    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": pageUrl,
          url: pageUrl,
          name: title,
          description: summary,
          inLanguage: lang,
          license: trend.meta.license,
          dateModified: trend.meta.last_verified,
        },
        ...trend.claims.map((claim) => ({
          "@type": "ClaimReview",
          url: `${pageUrl}#claim-${claim.id}`,
          claimReviewed: pickLocalizedText(
            claim.text,
            lang,
            config.default_locale
          ),
          author: { "@type": "Organization", name: appName },
          reviewRating: {
            "@type": "Rating",
            alternateName: `${claim.certainty} (${interpretation})`,
          },
        })),
      ],
    };

    let script = document.getElementById(
      "fs-dynamic-jsonld"
    ) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = "fs-dynamic-jsonld";
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(jsonLd);
  }, [trend, lang, config.default_locale, strings]);

  const countries = useMemo(() => {
    if (!trend) return [];
    return Object.keys(trend.confidence_by_country);
  }, [trend]);

  const activeConfidence = useMemo(() => {
    if (!trend || !activeCountry) return null;
    return trend.confidence_by_country[activeCountry] ?? null;
  }, [trend, activeCountry]);

  const highlightedChain = useMemo(() => {
    if (!activeConfidence) return new Set<string>();
    return new Set(activeConfidence.chain);
  }, [activeConfidence]);

  const trendTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of indexData.trends) {
      map.set(
        entry.id,
        pickLocalizedText(entry.names, lang, config.default_locale)
      );
    }
    return map;
  }, [indexData.trends, lang, config.default_locale]);

  const handleSelectCountry = (code: string | null) => {
    setActiveCountry(code);
    setSyncedRule(code ? "path_to_country" : "first_seen");
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <p className="font-mono-tabular text-sm text-ink-muted">
          {t(strings, "app.loading", "…")}
        </p>
      </div>
    );
  }

  if (notFound || !trend) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
        <h1 className="font-display text-3xl font-semibold text-ink">
          {t(strings, "unknown.title")}
        </h1>
        <p className="mt-3 text-sm text-ink-muted">{t(strings, "unknown.text")}</p>
        <button
          type="button"
          onClick={() => onNavigate({ view: "home", lang })}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 border border-ink bg-ink px-4 py-2 text-xs font-semibold text-paper"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(strings, "story.back")}</span>
        </button>
      </div>
    );
  }

  const title = pickLocalizedText(trend.names, lang, config.default_locale);
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  const kindLabel = t(strings, `kind.${trend.kind}`, trend.kind);
  const firstStep = trend.first_seen
    ? trend.journey.find((j) => j.id === trend.first_seen?.id)
    : undefined;

  const platformNameFor = (pid: string) =>
    config.platforms.find((p) => p.id === pid)?.name ?? pid;

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <a
        href={`/${lang}/`}
        onClick={(e) => {
          e.preventDefault();
          onNavigate({ view: "home", lang });
        }}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t(strings, "story.back")}</span>
      </a>

      {/* Asymmetric Editorial Header */}
      <header className="mt-6 grid gap-8 border-b border-hairline pb-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-lapis">
            {kindLabel}
            {trend.aliases.length > 0 ? ` · ${trend.aliases.join(" / ")}` : ""}
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            {summary}
          </p>
        </div>

        <aside className="flex flex-col justify-between gap-4 border border-hairline bg-stone-warm/60 p-5 lg:col-span-4">
          <div className="space-y-2 text-xs text-ink-muted">
            <p className="font-medium text-ink">
              {t(strings, "story.disclaimer")}
            </p>
            <p className="font-mono-tabular">
              {t(strings, "story.last_verified")}: {trend.meta.last_verified}
            </p>
            {trend.motifs.length > 0 && (
              <p className="font-mono-tabular">
                {trend.motifs.join(" · ")}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 border border-ink bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:border-lapis hover:bg-lapis"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "story.share")}</span>
          </button>
        </aside>
      </header>

      {/* First Documented Trace */}
      {firstStep && (
        <section aria-labelledby="first-seen-heading" className="mt-10">
          <h2
            id="first-seen-heading"
            className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-forest"
          >
            {t(strings, "story.first")}
          </h2>

          <div className="mt-3 grid gap-6 border border-hairline bg-white p-6 lg:grid-cols-12">
            <div className="min-w-0 space-y-3 lg:col-span-6">
              <p className="font-mono-tabular text-xs text-ink-muted">
                {firstStep.published}
                {firstStep.country
                  ? ` · ${getCountryName(firstStep.country, lang)}`
                  : ""}
                {` · ${platformNameFor(firstStep.platform)} · ${firstStep.account}`}
              </p>
              <h3 className="font-display text-2xl font-semibold text-ink">
                {pickLocalizedText(
                  firstStep.title,
                  lang,
                  config.default_locale
                )}
              </h3>
              {firstStep.description && (
                <p className="text-sm leading-relaxed text-ink-muted">
                  {pickLocalizedText(
                    firstStep.description,
                    lang,
                    config.default_locale
                  )}
                </p>
              )}
              <p className="font-mono-tabular text-xs font-medium text-forest">
                {t(
                  strings,
                  `certainty.${firstStep.certainty}`,
                  firstStep.certainty
                )}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                {firstStep.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-lapis underline underline-offset-4"
                  >
                    <span>{src.title || t(strings, "story.source")}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <MediaFacade
                title={pickLocalizedText(
                  firstStep.title,
                  lang,
                  config.default_locale
                )}
                platformId={firstStep.platform}
                platformName={platformNameFor(firstStep.platform)}
                platforms={config.platforms}
                url={firstStep.url}
                availability={firstStep.availability}
                archiveUrl={firstStep.archive_url}
                media={firstStep.media}
                strings={strings}
              />
            </div>
          </div>
        </section>
      )}

      {/* Synchronized Timeline / Propagation Graph / Geo Diffusion Map */}
      <section aria-labelledby="journey-heading" className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <h2
            id="journey-heading"
            className="font-display text-2xl font-semibold text-ink"
          >
            {t(strings, "story.journey")}
          </h2>

          {/* View Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-1 border border-hairline bg-stone-warm/60 p-1 text-xs">
            {(
              [
                ["timeline", t(strings, "story.view_timeline")],
                ["graph", t(strings, "story.view_graph")],
                ["map", t(strings, "story.view_map")],
              ] as Array<[VisualizationTab, string]>
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                aria-pressed={activeTab === tabKey}
                className={`cursor-pointer px-3 py-1.5 transition-colors ${
                  activeTab === tabKey
                    ? "bg-ink font-semibold text-paper"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Country Path Highlighter & Lineage Strength Readout */}
        {countries.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-hairline bg-stone-warm/40 px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-medium text-ink-muted">
                {t(strings, "story.path_highlight")}:
              </span>
              <button
                type="button"
                onClick={() => handleSelectCountry(null)}
                aria-pressed={activeCountry === null}
                className={`cursor-pointer border px-2.5 py-1 transition-colors ${
                  activeCountry === null
                    ? "border-ink bg-ink font-semibold text-paper"
                    : "border-hairline bg-white text-ink-muted hover:text-ink"
                }`}
              >
                {t(strings, "story.all_countries")}
              </button>
              {countries.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() =>
                    handleSelectCountry(activeCountry === code ? null : code)
                  }
                  aria-pressed={activeCountry === code}
                  className={`cursor-pointer border px-2.5 py-1 transition-colors ${
                    activeCountry === code
                      ? "border-lapis bg-lapis font-semibold text-paper"
                      : "border-hairline bg-white text-ink hover:border-ink/40"
                  }`}
                >
                  {getCountryName(code, lang)} ({code})
                </button>
              ))}
            </div>

            {activeConfidence && (
              <div className="font-mono-tabular text-xs text-ink">
                <span className="text-ink-muted">
                  {t(strings, "story.lineage_confidence")}:{" "}
                </span>
                <button
                  type="button"
                  onClick={() => setSyncedRule("lineage_confidence")}
                  className="cursor-pointer font-semibold text-lapis underline-offset-4 hover:underline"
                >
                  {t(
                    strings,
                    `certainty.${activeConfidence.weakest_certainty}`,
                    activeConfidence.weakest_certainty
                  )}
                </button>
                <span> · </span>
                <span className="text-ink-muted">
                  {activeConfidence.available_or_archived}/
                  {activeConfidence.total_steps}{" "}
                  {t(strings, "story.available_ratio")}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 space-y-6">
          {activeTab === "graph" && (
            <PropagationGraph
              trend={trend}
              lang={lang}
              config={config}
              strings={strings}
              highlightedChain={highlightedChain}
              selectedStepId={selectedStepId}
              onSelectStep={(id) => setSelectedStepId(id)}
            />
          )}

          {activeTab === "map" && (
            <GeoDiffusionMap
              trend={trend}
              lang={lang}
              strings={strings}
              activeCountry={activeCountry}
              onSelectCountry={handleSelectCountry}
            />
          )}

          {/* Chronological Steps */}
          <div className="divide-y divide-hairline border border-hairline bg-white">
            {trend.journey
              .filter((step) => {
                if (activeTab === "timeline") {
                  if (activeCountry && highlightedChain.size > 0) {
                    return highlightedChain.has(step.id);
                  }
                  return true;
                }
                if (selectedStepId) {
                  return step.id === selectedStepId;
                }
                if (activeCountry && highlightedChain.size > 0) {
                  return highlightedChain.has(step.id);
                }
                return true;
              })
              .map((step) => {
                const stepTitle = pickLocalizedText(
                  step.title,
                  lang,
                  config.default_locale
                );
                const stepDesc = step.description
                  ? pickLocalizedText(
                      step.description,
                      lang,
                      config.default_locale
                    )
                  : "";
                const countryName = step.country
                  ? getCountryName(step.country, lang)
                  : "";
                const isHighlighted = highlightedChain.has(step.id);

                return (
                  <article
                    key={step.id}
                    className={`grid gap-6 p-6 lg:grid-cols-12 ${
                      isHighlighted ? "bg-stone-warm/40" : ""
                    }`}
                  >
                    <div className="min-w-0 lg:col-span-7">
                      <p className="font-mono-tabular text-xs text-ink-muted">
                        <span className="font-semibold text-ink">
                          {step.id.toUpperCase()}
                        </span>
                        <span> · {step.published}</span>
                        {countryName && <span> · {countryName}</span>}
                        <span>
                          {" "}
                          · {platformNameFor(step.platform)} · {step.account} (
                          {step.creator_display})
                        </span>
                      </p>

                      <h3 className="mt-2 font-display text-xl font-semibold text-ink">
                        {stepTitle}
                      </h3>

                      {stepDesc && (
                        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                          {stepDesc}
                        </p>
                      )}

                      {step.derives_from.length > 0 && (
                        <p className="mt-2.5 font-mono-tabular text-xs text-ink-muted">
                          {t(strings, "story.derives_from")}:{" "}
                          {step.derives_from
                            .map(
                              (d) =>
                                `${d.id.toUpperCase()} (${t(
                                  strings,
                                  `derive.${d.type}`,
                                  d.type
                                )})`
                            )
                            .join(", ")}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                        <span className="font-mono-tabular text-ink-muted">
                          {t(
                            strings,
                            `certainty.${step.certainty}`,
                            step.certainty
                          )}
                        </span>
                        {step.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-lapis underline underline-offset-4"
                          >
                            <span>{src.title || t(strings, "story.proof")}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>

                    <div className="min-w-0 lg:col-span-5">
                      <MediaFacade
                        title={stepTitle}
                        platformId={step.platform}
                        platformName={platformNameFor(step.platform)}
                        platforms={config.platforms}
                        url={step.url}
                        availability={step.availability}
                        archiveUrl={step.archive_url}
                        media={step.media}
                        strings={strings}
                      />
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
      </section>

      {/* Two Versions Exist */}
      <div className="mt-12" onClick={() => setSyncedRule("conflicting_claims")}>
        <ConflictComparator
          trend={trend}
          lang={lang}
          config={config}
          strings={strings}
        />
      </div>

      {/* Bridges & Related Trends */}
      {(trend.bridges.length > 0 || trend.related.length > 0) && (
        <section className="mt-12 grid gap-6 border-t border-hairline pt-8 md:grid-cols-2">
          {trend.bridges.length > 0 && (
            <div className="border border-hairline bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-ink">
                  {t(strings, "story.bridges")}
                </h3>
                <button
                  type="button"
                  onClick={() => setSyncedRule("platform_bridges")}
                  className="cursor-pointer font-mono-tabular text-xs text-lapis underline-offset-4 hover:underline"
                >
                  openCypher
                </button>
              </div>
              <ul className="mt-3 space-y-2 font-mono-tabular text-xs text-ink-muted">
                {trend.bridges.map((b) => (
                  <li
                    key={`${b.from_id}-${b.to_id}`}
                    className="border-b border-hairline pb-2 last:border-b-0 last:pb-0"
                  >
                    <span className="font-semibold text-ink">
                      {b.from_id.toUpperCase()} → {b.to_id.toUpperCase()}
                    </span>{" "}
                    · {b.from_country ? getCountryName(b.from_country, lang) : "—"} →{" "}
                    {b.to_country ? getCountryName(b.to_country, lang) : "—"} ·{" "}
                    {platformNameFor(b.from_platform)} →{" "}
                    {platformNameFor(b.to_platform)} · {b.published}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {trend.related.length > 0 && (
            <div className="border border-hairline bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-ink">
                  {t(strings, "story.related")}
                </h3>
                <button
                  type="button"
                  onClick={() => setSyncedRule("related_trends")}
                  className="cursor-pointer font-mono-tabular text-xs text-lapis underline-offset-4 hover:underline"
                >
                  openCypher
                </button>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                {trend.related.map((rel) => (
                  <li key={rel.trend_id}>
                    <a
                      href={`/${lang}/trend/${rel.trend_id}/`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({
                          view: "trend",
                          lang,
                          trendId: rel.trend_id,
                        });
                      }}
                      className="font-semibold text-lapis underline underline-offset-4"
                    >
                      {trendTitleById.get(rel.trend_id) ?? rel.trend_id}
                    </a>{" "}
                    <span className="font-mono-tabular">
                      (
                      {rel.reasons
                        .map(
                          (r) =>
                            `${t(strings, `related.reason_${r.kind}`, r.kind)}: ${r.value}`
                        )
                        .join(", ")}
                      )
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Relate openCypher Inspector (Synchronized with Story) */}
      <div className="mt-12">
        <CypherExplorer
          trendId={trend.id}
          activeCountry={activeCountry}
          firstCountry={trend.first_seen?.country ?? null}
          syncedRule={syncedRule}
          strings={strings}
        />
      </div>

      <ShareModal
        open={shareOpen}
        trend={trend}
        lang={lang}
        config={config}
        strings={strings}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
};
