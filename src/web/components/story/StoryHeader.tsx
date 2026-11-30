import React from "react";
import { Clock, PencilLine, Share2 } from "lucide-react";
import { pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import { StoryHeaderCarousel } from "./StoryHeaderCarousel";

interface StoryHeaderProps {
  trend: ExportedTrendPayload;
  focusedStepId: string | null;
  isPlaying: boolean;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onOpenShare: () => void;
  onReportEarlierTrace: () => void;
  onProposeCorrection: () => void;
  onSelectStep: (stepId: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onTogglePlay: () => void;
}

export const StoryHeader: React.FC<StoryHeaderProps> = ({
  trend,
  focusedStepId,
  isPlaying,
  lang,
  config,
  strings,
  onOpenShare,
  onReportEarlierTrace,
  onProposeCorrection,
  onSelectStep,
  onPrevStep,
  onNextStep,
  onTogglePlay,
}) => {
  const title = pickLocalizedText(trend.names, lang, config.default_locale);
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  const kindLabel = t(strings, `kind.${trend.kind}`, trend.kind);
  const uniqueCountries = new Set(
    trend.journey.map((s) => s.country).filter(Boolean)
  ).size;

  return (
    <header className="mt-6 grid items-center gap-8 border-b border-hairline/80 pb-10 lg:grid-cols-12 lg:gap-12">
      <div className="min-w-0 lg:col-span-6">
        <p className="fs-eyebrow">
          t₀ · {kindLabel}
          {trend.aliases.length > 0 ? ` · ${trend.aliases.slice(0, 2).join(" / ")}` : ""}
        </p>

        <h1 className="mt-4 font-display text-5xl font-semibold leading-[0.98] tracking-tight text-ink sm:text-6xl">
          {title}
        </h1>

        <p className="mt-4 line-clamp-3 max-w-xl text-base leading-relaxed text-ink-muted">
          {summary}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-hairline pt-4 font-mono-tabular text-xs text-ink-muted">
          <span>
            {trend.journey.length} {t(strings, "home.steps_count")}
          </span>
          <span>
            {uniqueCountries} {t(strings, "home.countries_count")}
          </span>
          <span>
            {t(strings, "story.last_verified")}: {trend.meta.last_verified}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenShare}
            className="fs-button-primary inline-flex cursor-pointer items-center gap-2 whitespace-nowrap px-4 py-2 text-xs"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "story.share")}</span>
          </button>

          <button
            type="button"
            onClick={onReportEarlierTrace}
            className="fs-button-secondary inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs"
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "story.report_earlier_trace")}</span>
          </button>

          <button
            type="button"
            onClick={onProposeCorrection}
            className="fs-button-secondary inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "story.propose_correction")}</span>
          </button>
        </div>

        <p className="mt-3 text-xs text-ink-muted">
          {t(strings, "story.disclaimer")}
        </p>
      </div>

      <div className="min-w-0 lg:col-span-6">
        <StoryHeaderCarousel
          trendId={trend.id}
          trendTitle={title}
          steps={trend.journey}
          firstSeenId={trend.first_seen?.id ?? null}
          focusedStepId={focusedStepId}
          isPlaying={isPlaying}
          lang={lang}
          config={config}
          strings={strings}
          onSelectStep={onSelectStep}
          onPrevStep={onPrevStep}
          onNextStep={onNextStep}
          onTogglePlay={onTogglePlay}
        />
      </div>
    </header>
  );
};
