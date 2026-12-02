import React from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { resolveMediaVisualUrl } from "../../../core/mediaVisual";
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
  const platformName = getPlatformDisplayName(
    step.platform,
    config.platforms,
    strings
  );
  const isOrigin = step.id === firstSeenId;
  const fallbackCoverUrl = resolveTrendCoverUrl(trendId);

  return (
    <article
      style={
        staggerMs !== undefined
          ? ({ "--stagger-delay": `${staggerMs}ms` } as React.CSSProperties)
          : undefined
      }
      className={className}
    >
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
        isHighlighted={isHighlighted}
        showStepNav={showStepNav}
        isRtl={lang === "ar"}
        onPrevStep={onPrevStep}
        onNextStep={onNextStep}
      >
        <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] text-white/75">
          {isOrigin && <span className="font-semibold text-blue-300">t₀ ·</span>}
          <span dir="ltr">{step.published}</span>
          {countryName && <span>· {countryName}</span>}
          <span className="truncate">· {step.account}</span>
        </div>

        <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug text-white sm:text-2xl">
          {stepTitle}
        </h3>

        {stepDesc && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-white/80">
            {stepDesc}
          </p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/15 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-tabular font-medium text-emerald-300">
              {t(strings, `certainty.${step.certainty}`, step.certainty)}
            </span>

            {step.derives_from.map((d) => (
              <button
                key={`${d.id}-${d.type}`}
                type="button"
                onClick={() => onSelectStep(d.id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono-tabular text-[11px] text-white transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-3 w-3 rtl:rotate-180" aria-hidden="true" />
                {t(strings, `derive.${d.type}`, d.type)}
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
                className="inline-flex items-center gap-1 font-medium text-blue-200 underline underline-offset-4 transition-colors hover:text-white"
              >
                <span>{src.publisher || t(strings, "story.proof")}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </MediaFacade>
    </article>
  );
};
