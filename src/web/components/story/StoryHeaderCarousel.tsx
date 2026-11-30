import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
} from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import {
  isYouTubeLetterboxedThumb,
  selectCarouselSlideUrl,
} from "../../utils/carousel";
import { resolveTrendCoverUrl } from "../../utils/coverArt";
import { getPlatformDisplayName } from "../../utils/platformMeta";

interface StoryHeaderCarouselProps {
  trendId: string;
  trendTitle: string;
  steps: ExportedTrendPayload["journey"];
  firstSeenId: string | null;
  focusedStepId: string | null;
  isPlaying: boolean;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onSelectStep: (stepId: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onTogglePlay: () => void;
}

export const StoryHeaderCarousel: React.FC<StoryHeaderCarouselProps> = ({
  trendId,
  trendTitle,
  steps,
  firstSeenId,
  focusedStepId,
  isPlaying,
  lang,
  config,
  strings,
  onSelectStep,
  onPrevStep,
  onNextStep,
  onTogglePlay,
}) => {
  const [failedStepIds, setFailedStepIds] = useState<Set<string>>(() => new Set());

  if (steps.length === 0) return null;

  const foundIdx = steps.findIndex((s) => s.id === focusedStepId);
  const activeIdx = foundIdx >= 0 ? foundIdx : 0;
  const activeStep = steps[activeIdx];
  const isOrigin = activeStep.id === firstSeenId;
  const activeStepTitle = pickLocalizedText(
    activeStep.title,
    lang,
    config.default_locale
  );
  const activeCountry = activeStep.country
    ? getCountryName(activeStep.country, lang)
    : null;
  const activePlatform = getPlatformDisplayName(
    activeStep.platform,
    config.platforms
  );
  const counterLabel = `${String(activeIdx + 1).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}`;
  const isRtl = lang === "ar";

  return (
    <div className="relative aspect-video w-full overflow-hidden border border-stage-border bg-stage">
      <div className="h-full w-full overflow-hidden" dir="ltr">
        <div
          className="flex h-full transition-transform duration-300 ease-out will-change-transform"
          style={{ transform: `translate3d(-${activeIdx * 100}%, 0, 0)` }}
        >
          {steps.map((step, idx) => {
            const isFailed = failedStepIds.has(step.id);
            const thumbUrl = step.media?.thumbnail_url;
            const imgUrl = selectCarouselSlideUrl(
              idx,
              thumbUrl,
              resolveTrendCoverUrl(trendId, thumbUrl),
              isFailed
            );
            const cropYouTube = idx > 0 && isYouTubeLetterboxedThumb(thumbUrl);

            return (
              <div key={step.id} className="h-full w-full shrink-0">
                {!isFailed ? (
                  <img
                    src={imgUrl}
                    alt={`${trendTitle} — ${step.id.toUpperCase()}`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedStepIds((prev) => {
                        const next = new Set(prev);
                        next.add(step.id);
                        return next;
                      })
                    }
                    className={`h-full w-full object-cover ${
                      cropYouTube
                        ? "scale-[1.16]"
                        : idx === 0 && trendId === "jerusalema-dance-challenge"
                          ? "scale-[1.08]"
                          : ""
                    }`}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-stage via-stage-elevated to-lapis/35 p-6 text-stage-ink"
                  >
                    <span className="font-mono-tabular text-xs text-lapis-bright">
                      {step.id === firstSeenId ? "t₀" : step.id.toUpperCase()}
                    </span>
                    <span className="font-display text-2xl font-semibold">
                      {pickLocalizedText(step.title, lang, config.default_locale)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stage via-stage/75 to-stage/30"
      />

      {/* Top carousel toolbar */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3.5 text-stage-ink"
      >
        <span className="border border-stage-border bg-stage/85 px-2.5 py-1 font-mono-tabular text-xs font-semibold text-lapis-bright backdrop-blur-[2px]">
          {isOrigin
            ? `t₀ · ${activeStep.id.toUpperCase()}`
            : activeStep.id.toUpperCase()}
        </span>

        {steps.length > 1 && (
          <div className="flex items-center gap-1.5 border border-stage-border bg-stage/85 p-1 backdrop-blur-[2px]">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-pressed={isPlaying}
              aria-label={t(
                strings,
                isPlaying ? "story.pause_trace" : "story.play_trace"
              )}
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-stage-ink transition-colors hover:bg-stage-elevated hover:text-lapis-bright"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onPrevStep}
              aria-label={t(strings, "story.prev_step")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-stage-ink transition-colors hover:bg-stage-elevated hover:text-lapis-bright"
            >
              <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            </button>

            <span dir="ltr" className="px-1.5 font-mono-tabular text-[11px] text-stage-muted">
              {counterLabel}
            </span>

            <button
              type="button"
              onClick={onNextStep}
              aria-label={t(strings, "story.next_step")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-stage-ink transition-colors hover:bg-stage-elevated hover:text-lapis-bright"
            >
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom caption + external source link + clickable step indicators */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 p-4 text-stage-ink sm:p-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-mono-tabular text-xs font-semibold text-lapis-bright">
              {isOrigin ? `t₀ · ${t(strings, "story.first")}` : activeStepTitle}
            </p>
            <p className="mt-1 truncate font-mono-tabular text-xs text-stage-muted">
              {activeStep.published}
              {activeCountry ? ` · ${activeCountry}` : ""}
              {activePlatform ? ` · ${activePlatform}` : ""} · {activeStep.account}
            </p>
          </div>

          <a
            href={activeStep.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 border border-stage-border bg-stage/90 px-3 py-1.5 text-xs font-medium text-stage-ink transition-colors hover:border-lapis-bright"
          >
            <span>{t(strings, "story.open_original")}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>

        {steps.length > 1 && (
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
          >
            {steps.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-label={`${step.id.toUpperCase()} — ${pickLocalizedText(step.title, lang, config.default_locale)}`}
                aria-pressed={idx === activeIdx}
                className="group/bar cursor-pointer py-1 focus:outline-none"
              >
                <span
                  className={`block h-[3px] w-full transition-colors ${
                    idx === activeIdx
                      ? "bg-lapis-bright"
                      : "bg-stage-ink/30 group-hover/bar:bg-stage-ink/70"
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
