import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  List,
  Pause,
  Play,
} from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";

interface StoryChronicleRailProps {
  steps: ExportedTrendPayload["journey"];
  firstSeenId: string | null;
  focusedStepId: string | null;
  highlightedChain: Set<string>;
  isPlaying: boolean;
  timelineMode: "focus" | "all";
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onSelectStep: (stepId: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onTogglePlay: () => void;
  onChangeMode: (mode: "focus" | "all") => void;
}

export const StoryChronicleRail: React.FC<StoryChronicleRailProps> = ({
  steps,
  firstSeenId,
  focusedStepId,
  highlightedChain,
  isPlaying,
  timelineMode,
  lang,
  config,
  strings,
  onSelectStep,
  onPrevStep,
  onNextStep,
  onTogglePlay,
  onChangeMode,
}) => {
  if (steps.length === 0) return null;

  const activeIdx = Math.max(
    0,
    steps.findIndex((step) => step.id === focusedStepId)
  );
  const progressScale = (activeIdx + 1) / steps.length;

  return (
    <div className="border border-hairline bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-pressed={isPlaying}
            className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              isPlaying
                ? "border-lapis bg-lapis text-white"
                : "border-hairline bg-paper text-ink hover:border-ink/40"
            }`}
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isPlaying
                ? t(strings, "story.pause_trace")
                : t(strings, "story.play_trace")}
            </span>
          </button>

          <button
            type="button"
            onClick={onPrevStep}
            aria-label={t(strings, "story.prev_step")}
            className="cursor-pointer border border-hairline bg-paper p-1.5 text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
          >
            <ChevronLeft
              className="h-3.5 w-3.5 rtl:rotate-180"
              aria-hidden="true"
            />
          </button>

          <span className="px-1.5 font-mono-tabular text-xs text-ink-muted">
            {String(activeIdx + 1).padStart(2, "0")} /{" "}
            {String(steps.length).padStart(2, "0")}
          </span>

          <button
            type="button"
            onClick={onNextStep}
            aria-label={t(strings, "story.next_step")}
            className="cursor-pointer border border-hairline bg-paper p-1.5 text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
          >
            <ChevronRight
              className="h-3.5 w-3.5 rtl:rotate-180"
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex items-center gap-1 border border-hairline bg-stone-warm p-1 text-xs">
          <button
            type="button"
            onClick={() => onChangeMode("focus")}
            aria-pressed={timelineMode === "focus"}
            className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 transition-colors ${
              timelineMode === "focus"
                ? "bg-stage font-semibold text-stage-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Layers className="h-3 w-3" aria-hidden="true" />
            <span>{t(strings, "story.mode_focus")}</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode("all")}
            aria-pressed={timelineMode === "all"}
            className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 transition-colors ${
              timelineMode === "all"
                ? "bg-stage font-semibold text-stage-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <List className="h-3 w-3" aria-hidden="true" />
            <span>{t(strings, "story.mode_all")}</span>
          </button>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-3 h-[2px] w-full overflow-hidden bg-hairline"
      >
        <div
          className="h-full w-full origin-left bg-lapis transition-transform duration-300 ease-out rtl:origin-right"
          style={{ transform: `scaleX(${progressScale})` }}
        />
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {steps.map((step, idx) => {
          const isFocused = idx === activeIdx;
          const isOrigin = step.id === firstSeenId;
          const inChain = highlightedChain.has(step.id);
          const stepTitle = pickLocalizedText(
            step.title,
            lang,
            config.default_locale
          );
          const countryLabel = step.country
            ? `${step.country} · ${getCountryName(step.country, lang)}`
            : "—";

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectStep(step.id)}
              aria-current={isFocused ? "step" : undefined}
              className={`min-w-[148px] flex-1 cursor-pointer border px-3 py-2 text-start transition-all duration-200 ${
                isFocused
                  ? "border-lapis bg-paper shadow-sm"
                  : inChain
                    ? "border-lapis/40 bg-stone-warm/60 hover:border-lapis"
                    : "border-hairline bg-paper/60 hover:border-ink/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px]">
                <span
                  className={`font-semibold ${
                    isFocused || isOrigin ? "text-lapis" : "text-ink"
                  }`}
                >
                  {isOrigin
                    ? `t₀ · ${step.id.toUpperCase()}`
                    : step.id.toUpperCase()}
                </span>
                <span className="text-ink-muted">{step.published}</span>
              </div>
              <p className="mt-1 truncate text-xs font-medium text-ink">
                {stepTitle}
              </p>
              <p className="mt-0.5 truncate font-mono-tabular text-[10px] text-ink-muted">
                {countryLabel}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
