import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
} from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { resolveMediaVisualUrl } from "../../../core/mediaVisual";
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
    config.platforms,
    strings
  );
  const isRtl = lang === "ar";

  return (
    <div className="group relative aspect-video w-full overflow-hidden rounded-2xl bg-stage shadow-[0_16px_36px_-18px_rgba(17,19,24,0.34)]">
      <div className="h-full w-full overflow-hidden" dir="ltr">
        <div
          className="flex h-full transition-transform duration-300 ease-out will-change-transform"
          style={{ transform: `translate3d(-${activeIdx * 100}%, 0, 0)` }}
        >
          {steps.map((step, idx) => {
            const isFailed = failedStepIds.has(step.id);
            const thumbUrl = resolveMediaVisualUrl(
              step.media,
              step.url,
              step.platform,
              config.platforms
            );
            const imgUrl = selectCarouselSlideUrl(
              idx,
              thumbUrl,
              resolveTrendCoverUrl(trendId),
              isFailed
            );
            const cropYouTube = idx > 0 && isYouTubeLetterboxedThumb(thumbUrl);

            return (
              <div
                key={step.id}
                className="h-full w-full shrink-0 overflow-hidden"
              >
                {!isFailed ? (
                  <img
                    src={imgUrl}
                    alt={`${trendTitle} — ${pickLocalizedText(step.title, lang, config.default_locale)}`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedStepIds((prev) => {
                        const next = new Set(prev);
                        next.add(step.id);
                        return next;
                      })
                    }
                    className={`h-full w-full object-cover transition-transform duration-500 ${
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
                    className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-stage via-stage-elevated to-lapis/35 p-6 text-white"
                  >
                    <span className="font-mono-tabular text-xs text-blue-300">
                      {step.id === firstSeenId ? "t₀" : step.published}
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
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15"
      />

      {/* Minimal top-right Play/Pause circular glass control */}
      {steps.length > 1 && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-end p-3.5"
        >
          <button
            type="button"
            onClick={onTogglePlay}
            aria-pressed={isPlaying}
            aria-label={t(
              strings,
              isPlaying ? "story.pause_trace" : "story.play_trace"
            )}
            className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-colors hover:bg-black/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis-bright"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      {/* Hover-revealed circular glass navigation arrows */}
      {steps.length > 1 && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          className="pointer-events-none absolute inset-x-3.5 top-[38%] z-20 flex -translate-y-1/2 items-center justify-between"
        >
          <button
            type="button"
            onClick={onPrevStep}
            aria-label={t(strings, "story.prev_step")}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onNextStep}
            aria-label={t(strings, "story.next_step")}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bottom Frosted Glass Panel */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="absolute inset-x-0 bottom-0 z-10 border-t border-white/15 bg-black/40 px-4 pb-4 pt-3 text-white backdrop-blur-md sm:px-5"
      >
        {steps.length > 1 && (
          <div
            className="mb-2.5 grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
          >
            {steps.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-label={pickLocalizedText(
                  step.title,
                  lang,
                  config.default_locale
                )}
                aria-pressed={idx === activeIdx}
                className="group/bar cursor-pointer py-1 focus:outline-none"
              >
                <span
                  className={`block h-[2px] w-full rounded-full transition-colors ${
                    idx === activeIdx
                      ? "bg-white"
                      : "bg-white/30 group-hover/bar:bg-white/65"
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {isOrigin ? (
                <>
                  <span className="font-mono-tabular text-blue-300">t₀</span>{" "}
                  <span aria-hidden="true" className="text-white/40">
                    ·
                  </span>{" "}
                  {t(strings, "story.first")}
                </>
              ) : (
                activeStepTitle
              )}
            </p>
            <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-white/75">
              <span dir="ltr">{activeStep.published}</span>
              {activeCountry ? ` · ${activeCountry}` : ""}
              {activePlatform ? ` · ${activePlatform}` : ""} · {activeStep.account}
            </p>
          </div>

          <a
            href={activeStep.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
          >
            <span>{t(strings, "story.open_original")}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
};
