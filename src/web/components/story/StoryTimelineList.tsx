import React from "react";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import { getPlatformDisplayName } from "../../utils/platformMeta";
import { StoryStepCard } from "./StoryStepCard";

interface StoryTimelineListProps {
  trendId: string;
  steps: ExportedTrendPayload["journey"];
  firstSeenId: string | null;
  focusedStepId: string | null;
  highlightedChain: Set<string>;
  viewMode: "focus" | "all";
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onSelectStep: (stepId: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export const StoryTimelineList: React.FC<StoryTimelineListProps> = ({
  trendId,
  steps,
  firstSeenId,
  focusedStepId,
  highlightedChain,
  viewMode,
  lang,
  config,
  strings,
  onSelectStep,
  onPrevStep,
  onNextStep,
}) => {
  if (steps.length === 0) return null;

  const activeIdx = Math.max(
    0,
    steps.findIndex((s) => s.id === focusedStepId)
  );
  const activeStep = steps[activeIdx];

  if (viewMode === "focus") {
    if (steps.length === 1) {
      return (
        <StoryStepCard
          key={activeStep.id}
          trendId={trendId}
          step={activeStep}
          firstSeenId={firstSeenId}
          isHighlighted={highlightedChain.has(activeStep.id)}
          className="animate-stage-enter"
          lang={lang}
          config={config}
          strings={strings}
          onSelectStep={onSelectStep}
          onPrevStep={onPrevStep}
          onNextStep={onNextStep}
        />
      );
    }

    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="relative flex flex-col gap-2.5 ps-6 lg:col-span-5">
          <div
            aria-hidden="true"
            className="absolute inset-y-4 start-2 w-px bg-hairline"
          />
          {steps.map((step, idx) => {
            const isSelected = step.id === activeStep.id;
            const isOrigin = step.id === firstSeenId;
            const isHighlighted = highlightedChain.has(step.id);
            const stepTitle = pickLocalizedText(
              step.title,
              lang,
              config.default_locale
            );
            const countryName = step.country
              ? getCountryName(step.country, lang)
              : "";
            const platformName = getPlatformDisplayName(
              step.platform,
              config.platforms
            );

            return (
              <div key={step.id} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute -start-6 top-5 flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
                    isSelected
                      ? "border-lapis bg-lapis"
                      : isOrigin || isHighlighted
                        ? "border-lapis bg-surface"
                        : "border-hairline bg-surface"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected
                        ? "bg-white"
                        : isOrigin || isHighlighted
                          ? "bg-lapis"
                          : "bg-ink/40"
                    }`}
                  />
                </span>

                <button
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  aria-current={isSelected ? "step" : undefined}
                  className={`w-full cursor-pointer border p-3.5 text-start transition-all duration-200 ${
                    isSelected
                      ? "border-lapis bg-surface shadow-[0_12px_26px_-18px_rgba(29,78,216,0.38)]"
                      : "border-hairline bg-surface/70 hover:border-ink/40 hover:bg-surface"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px] text-ink-muted">
                    <span
                      className={`font-semibold ${
                        isSelected || isOrigin ? "text-lapis" : "text-ink"
                      }`}
                    >
                      {isOrigin
                        ? `t₀ · ${step.id.toUpperCase()}`
                        : `0${idx + 1} · ${step.id.toUpperCase()}`}
                    </span>
                    <span>{step.published}</span>
                  </div>
                  <p className="mt-1 line-clamp-1 font-display text-base font-semibold text-ink">
                    {stepTitle}
                  </p>
                  <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-ink-muted">
                    {countryName ? `${countryName} · ` : ""}
                    {platformName}
                  </p>
                </button>
              </div>
            );
          })}
        </div>

        <div className="min-w-0 lg:col-span-7">
          <div className="overflow-hidden" dir="ltr">
            <div
              className="flex items-start transition-transform duration-300 ease-out will-change-transform"
              style={{ transform: `translate3d(-${activeIdx * 100}%, 0, 0)` }}
            >
              {steps.map((step) => (
                <div
                  key={step.id}
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  aria-hidden={step.id !== activeStep.id}
                  inert={step.id !== activeStep.id}
                  className="w-full shrink-0"
                >
                  <StoryStepCard
                    trendId={trendId}
                    step={step}
                    firstSeenId={firstSeenId}
                    isHighlighted={highlightedChain.has(step.id)}
                    showStepNav
                    lang={lang}
                    config={config}
                    strings={strings}
                    onSelectStep={onSelectStep}
                    onPrevStep={onPrevStep}
                    onNextStep={onNextStep}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative space-y-5 ps-6">
      <div
        aria-hidden="true"
        className="absolute inset-y-6 start-2 w-px bg-hairline"
      />
      {steps.map((step, idx) => {
        const isOrigin = step.id === firstSeenId;
        const isHighlighted = highlightedChain.has(step.id);
        return (
          <div key={step.id} className="relative">
            <span
              aria-hidden="true"
              className={`absolute -start-6 top-6 flex h-4 w-4 items-center justify-center rounded-full border ${
                isOrigin || isHighlighted
                  ? "border-lapis bg-lapis"
                  : "border-hairline bg-surface"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOrigin || isHighlighted ? "bg-white" : "bg-ink/40"
                }`}
              />
            </span>
            <StoryStepCard
              trendId={trendId}
              step={step}
              firstSeenId={firstSeenId}
              isHighlighted={isHighlighted}
              className="animate-step-reveal"
              staggerMs={Math.min(idx, 8) * 55}
              lang={lang}
              config={config}
              strings={strings}
              onSelectStep={onSelectStep}
              onPrevStep={onPrevStep}
              onNextStep={onNextStep}
            />
          </div>
        );
      })}
    </div>
  );
};
