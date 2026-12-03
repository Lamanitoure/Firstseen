import React, { useEffect, useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import { pickLocalizedText, pickOriginalText } from "../../core/iso";
import { t } from "../i18n";
import type { AppConfig, ArchiveIndexPayload, RouteState } from "../types";
import { applyDocumentSeo } from "../utils/documentSeo";
import { ConflictComparator } from "./ConflictComparator";
import { CypherExplorer } from "./CypherExplorer";
import { GeoDiffusionMap } from "./GeoDiffusionMap";
import { PropagationGraph } from "./PropagationGraph";
import { StoryChronicleRail } from "./story/StoryChronicleRail";
import { StoryConnections } from "./story/StoryConnections";
import { StoryCountryFilterBar } from "./story/StoryCountryFilterBar";
import { StoryLoadBoundary } from "./story/StoryLoadBoundary";
import { StoryTimelineList } from "./story/StoryTimelineList";
import { useStoryDossier, type VisualizationTab } from "./story/useStoryDossier";
import { useTrendRecord } from "./story/useTrendRecord";

interface StoryAnalysisViewProps {
  trendId: string;
  lang: string;
  config: AppConfig;
  indexData: ArchiveIndexPayload;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

/** Relate's inspection workspace. It is deliberately isolated from the public story. */
export const StoryAnalysisView: React.FC<StoryAnalysisViewProps> = ({
  trendId,
  lang,
  config,
  indexData,
  strings,
  onNavigate,
}) => {
  const record = useTrendRecord(trendId);
  const dossier = useStoryDossier(record.trend);

  const trendTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of indexData.trends) {
      map.set(entry.id, pickOriginalText(entry.names, entry.name_origin_locale));
    }
    return map;
  }, [indexData.trends]);

  const trendThumbById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const entry of indexData.trends) map.set(entry.id, entry.thumbnail_url);
    return map;
  }, [indexData.trends]);

  useEffect(() => {
    if (!record.trend) return;
    const appName = t(strings, "app.name");
    const name = pickOriginalText(
      record.trend.names,
      record.trend.name_origin_locale
    );
    const summary = pickLocalizedText(
      record.trend.summary,
      lang,
      config.default_locale
    );
    applyDocumentSeo({
      title: `${t(strings, "story.analysis_title")} · ${name} — ${appName}`,
      description: t(strings, "story.analysis_description", summary),
      canonicalUrl: `${window.location.origin}/${lang}/trend/${record.trend.id}/`,
      lang,
      siteName: appName,
      ogType: "website",
      robots: "noindex,follow",
    });
  }, [record.trend, strings, lang, config.default_locale]);

  return (
    <StoryLoadBoundary
      trend={record.trend}
      loading={record.loading}
      lang={lang}
      strings={strings}
      onNavigate={onNavigate}
    >
      {(trend) => (
        <div className="fs-container py-10 sm:py-[4.5rem]">
          <a
            href={`/${lang}/trend/${trend.id}/`}
            onClick={(event) => {
              event.preventDefault();
              onNavigate({ view: "trend", lang, trendId: trend.id });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-lapis-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{t(strings, "story.back_to_story")}</span>
          </a>

          <header className="mt-8 border-b border-hairline pb-8 sm:mt-12">
            <p className="font-mono-tabular text-xs font-semibold uppercase tracking-[0.08em] text-lapis-ink">
              {t(strings, "story.analysis_kicker")}
            </p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
              {pickOriginalText(trend.names, trend.name_origin_locale)}
            </h1>
          </header>

          <section aria-labelledby="analysis-journey-heading" className="mt-12">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
              <h2 id="analysis-journey-heading" className="font-display text-2xl font-semibold text-ink">
                {t(strings, "story.journey")}
              </h2>
              <div className="fs-control flex flex-wrap items-center gap-1 bg-stone-warm/70 p-1 text-xs">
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
                    onClick={() => dossier.setActiveTab(tabKey)}
                    aria-pressed={dossier.activeTab === tabKey}
                    className={`cursor-pointer whitespace-nowrap px-3 py-1.5 transition-colors ${
                      dossier.activeTab === tabKey
                        ? "rounded-md bg-ink font-semibold text-paper shadow-sm"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <StoryCountryFilterBar
              countries={dossier.countries}
              activeCountry={dossier.activeCountry}
              activeConfidence={dossier.activeConfidence}
              lang={lang}
              strings={strings}
              onSelectCountry={dossier.handleSelectCountry}
              onSelectRule={dossier.setSyncedRule}
            />

            <div className="mt-6">
              <StoryChronicleRail
                steps={dossier.scrubberSteps}
                firstSeenId={trend.first_seen?.id ?? null}
                focusedStepId={dossier.focusedStepId}
                highlightedChain={dossier.highlightedChain}
                isPlaying={dossier.isPlayingTrace}
                timelineMode={dossier.timelineMode}
                lang={lang}
                config={config}
                strings={strings}
                onSelectStep={dossier.handleSelectStep}
                onPrevStep={() => dossier.handleStepDelta(-1)}
                onNextStep={() => dossier.handleStepDelta(1)}
                onTogglePlay={() => dossier.setIsPlayingTrace((value) => !value)}
                onChangeMode={dossier.setTimelineMode}
              />
            </div>

            <div key={dossier.activeTab} className="mt-6 space-y-6 animate-view-enter">
              {dossier.activeTab === "graph" && (
                <PropagationGraph
                  trend={trend}
                  lang={lang}
                  config={config}
                  strings={strings}
                  highlightedChain={dossier.highlightedChain}
                  selectedStepId={dossier.focusedStepId ?? dossier.selectedStepId}
                  onSelectStep={(id) => {
                    dossier.setIsPlayingTrace(false);
                    dossier.setSelectedStepId(id);
                    dossier.setFocusedStepId(id);
                  }}
                />
              )}
              {dossier.activeTab === "map" && (
                <GeoDiffusionMap
                  trend={trend}
                  lang={lang}
                  strings={strings}
                  activeCountry={dossier.activeCountry}
                  focusedCountry={dossier.focusedStep?.country?.toUpperCase() ?? null}
                  onSelectCountry={dossier.handleSelectCountry}
                />
              )}
              <StoryTimelineList
                trendId={trend.id}
                steps={dossier.visibleSteps}
                firstSeenId={trend.first_seen?.id ?? null}
                focusedStepId={dossier.focusedStepId}
                highlightedChain={dossier.highlightedChain}
                viewMode={dossier.timelineMode}
                lang={lang}
                config={config}
                strings={strings}
                onSelectStep={dossier.handleSelectStep}
                onPrevStep={() => dossier.handleStepDelta(-1)}
                onNextStep={() => dossier.handleStepDelta(1)}
              />
            </div>
          </section>

          <div className="mt-12" onClick={() => dossier.setSyncedRule("conflicting_claims")}>
            <ConflictComparator trend={trend} lang={lang} config={config} strings={strings} />
          </div>
          <StoryConnections
            trend={trend}
            lang={lang}
            config={config}
            strings={strings}
            trendTitleById={trendTitleById}
            trendThumbById={trendThumbById}
            onSelectRule={dossier.setSyncedRule}
            onNavigate={onNavigate}
          />
          <div className="mt-12">
            <CypherExplorer
              trendId={trend.id}
              activeCountry={dossier.activeCountry}
              firstCountry={trend.first_seen?.country ?? null}
              syncedRule={dossier.syncedRule}
              strings={strings}
            />
          </div>
        </div>
      )}
    </StoryLoadBoundary>
  );
};
