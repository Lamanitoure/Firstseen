import React, { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { pickLocalizedText } from "../../core/iso";
import { t } from "../i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  RouteState,
} from "../types";
import { ConflictComparator } from "./ConflictComparator";
import { CypherExplorer } from "./CypherExplorer";
import { GeoDiffusionMap } from "./GeoDiffusionMap";
import { PropagationGraph } from "./PropagationGraph";
import { ShareModal } from "./ShareModal";
import { StoryChronicleRail } from "./story/StoryChronicleRail";
import { StoryConnections } from "./story/StoryConnections";
import { StoryCountryFilterBar } from "./story/StoryCountryFilterBar";
import { StoryHeader } from "./story/StoryHeader";
import { StoryTimelineList } from "./story/StoryTimelineList";
import { useStoryDossier, type VisualizationTab } from "./story/useStoryDossier";

interface StoryViewProps {
  trendId: string;
  lang: string;
  config: AppConfig;
  indexData: ArchiveIndexPayload;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

export const StoryView: React.FC<StoryViewProps> = ({
  trendId,
  lang,
  config,
  indexData,
  strings,
  onNavigate,
}) => {
  const [shareOpen, setShareOpen] = useState(false);
  const dossier = useStoryDossier(trendId, lang, config, strings);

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

  const trendThumbById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const entry of indexData.trends) {
      map.set(entry.id, entry.thumbnail_url);
    }
    return map;
  }, [indexData.trends]);

  if (dossier.loading) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <p className="font-mono-tabular text-sm text-ink-muted">
          {t(strings, "app.loading", "…")}
        </p>
      </div>
    );
  }

  if (dossier.notFound || !dossier.trend) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
        <h1 className="font-display text-3xl font-semibold text-ink">
          {t(strings, "unknown.title")}
        </h1>
        <p className="mt-3 text-sm text-ink-muted">{t(strings, "unknown.text")}</p>
        <button
          type="button"
          onClick={() => onNavigate({ view: "home", lang })}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          <span>{t(strings, "story.back")}</span>
        </button>
      </div>
    );
  }

  const { trend } = dossier;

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
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        <span>{t(strings, "story.back")}</span>
      </a>

      <StoryHeader
        trend={trend}
        focusedStepId={dossier.focusedStepId}
        isPlaying={dossier.isPlayingTrace}
        lang={lang}
        config={config}
        strings={strings}
        onOpenShare={() => setShareOpen(true)}
        onReportEarlierTrace={() =>
          onNavigate({
            view: "contribute",
            lang,
            mode: "earlier_trace",
            trendId: trend.id,
          })
        }
        onProposeCorrection={() =>
          onNavigate({
            view: "contribute",
            lang,
            mode: "correction",
            trendId: trend.id,
          })
        }
        onSelectStep={dossier.handleSelectStep}
        onPrevStep={() => dossier.handleStepDelta(-1)}
        onNextStep={() => dossier.handleStepDelta(1)}
        onTogglePlay={() => dossier.setIsPlayingTrace((v) => !v)}
      />

      <section aria-labelledby="journey-heading" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <h2
            id="journey-heading"
            className="font-display text-2xl font-semibold text-ink"
          >
            {t(strings, "story.journey")}
          </h2>

          <div className="flex flex-wrap items-center gap-1 border border-hairline bg-stone-warm p-1 text-xs">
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
                    ? "bg-ink font-semibold text-paper"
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
            onTogglePlay={() => dossier.setIsPlayingTrace((v) => !v)}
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

      <div
        className="mt-10"
        onClick={() => dossier.setSyncedRule("conflicting_claims")}
      >
        <ConflictComparator
          trend={trend}
          lang={lang}
          config={config}
          strings={strings}
        />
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

      <div className="mt-10">
        <CypherExplorer
          trendId={trend.id}
          activeCountry={dossier.activeCountry}
          firstCountry={trend.first_seen?.country ?? null}
          syncedRule={dossier.syncedRule}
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
