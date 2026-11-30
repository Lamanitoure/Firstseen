import React from "react";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import { resolveTrendCoverUrl } from "../../utils/coverArt";
import { getPlatformDisplayName } from "../../utils/platformMeta";
import { MediaFacade } from "../MediaFacade";

interface StoryStepCardProps {
  trendId: string;
  step: ExportedTrendPayload["journey"][number];
  firstSeenId: string | null;
  isHighlighted: boolean;
  showStepNav?: boolean;
  className?: string;
  staggerMs?: number;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onSelectStep: (stepId: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export const StoryStepCard: React.FC<StoryStepCardProps> = ({
  trendId,
  step,
  firstSeenId,
  isHighlighted,
  showStepNav = false,
  className = "",
  staggerMs,
  lang,
  config,
  strings,
  onSelectStep,
  onPrevStep,
  onNextStep,
}) => {
  const stepTitle = pickLocalizedText(step.title, lang, config.default_locale);
  const stepDesc = step.description
    ? pickLocalizedText(step.description, lang, config.default_locale)
    : "";
  const countryName = step.country ? getCountryName(step.country, lang) : "";
  const platformName = getPlatformDisplayName(step.platform, config.platforms);
  const isOrigin = step.id === firstSeenId;
  const fallbackCoverUrl = resolveTrendCoverUrl(
    trendId,
    step.media?.thumbnail_url
  );

  return (
    <article
      style={
        staggerMs !== undefined
          ? ({ "--stagger-delay": `${staggerMs}ms` } as React.CSSProperties)
          : undefined
      }
      className={`border p-5 ${
        isHighlighted
          ? "border-lapis/50 bg-stone-warm/60"
          : "border-hairline bg-surface"
      } ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2 font-mono-tabular text-xs text-ink-muted">
          <span
            className={`font-semibold ${
              isOrigin || isHighlighted ? "text-lapis" : "text-ink"
            }`}
          >
            {isOrigin ? `t₀ · ${step.id.toUpperCase()}` : step.id.toUpperCase()}
          </span>
          <span>· {step.published}</span>
          {countryName && <span>· {countryName}</span>}
          <span className="truncate">
            · {platformName} · {step.account}
          </span>
        </div>

        {showStepNav && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPrevStep}
              aria-label={t(strings, "story.prev_step")}
              className="cursor-pointer border border-hairline bg-paper p-1 text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
            >
              <ChevronLeft
                className="h-3.5 w-3.5 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onNextStep}
              aria-label={t(strings, "story.next_step")}
              className="cursor-pointer border border-hairline bg-paper p-1 text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
            >
              <ChevronRight
                className="h-3.5 w-3.5 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>

      <MediaFacade
        title={stepTitle}
        platformId={step.platform}
        platformName={platformName}
        platforms={config.platforms}
        url={step.url}
        availability={step.availability}
        archiveUrl={step.archive_url}
        media={step.media}
        fallbackCoverUrl={fallbackCoverUrl}
        strings={strings}
      />

      <h3 className="mt-4 font-display text-xl font-semibold text-ink sm:text-2xl">
        {stepTitle}
      </h3>

      {stepDesc && (
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted">
          {stepDesc}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono-tabular font-medium text-forest">
            {t(strings, `certainty.${step.certainty}`, step.certainty)}
          </span>

          {step.derives_from.map((d) => (
            <button
              key={`${d.id}-${d.type}`}
              type="button"
              onClick={() => onSelectStep(d.id)}
              className="cursor-pointer border border-hairline bg-paper px-2 py-0.5 font-mono-tabular text-ink transition-colors hover:border-lapis hover:text-lapis"
            >
              ← {d.id.toUpperCase()} ({t(strings, `derive.${d.type}`, d.type)})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {step.sources.slice(0, 2).map((src) => (
            <a
              key={src.url}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-lapis underline underline-offset-4"
            >
              <span>{src.publisher || t(strings, "story.proof")}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </article>
  );
};
