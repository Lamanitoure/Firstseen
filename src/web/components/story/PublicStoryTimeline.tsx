import React from "react";
import { ExternalLink } from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import { resolveTrendCoverUrl } from "../../utils/coverArt";
import { getPlatformDisplayName } from "../../utils/platformMeta";
import { MediaFacade } from "../MediaFacade";

interface PublicStoryTimelineProps {
  trend: ExportedTrendPayload;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
}

/** A reading surface: dates, places, evidence — no graph or provenance controls. */
export const PublicStoryTimeline: React.FC<PublicStoryTimelineProps> = ({
  trend,
  lang,
  config,
  strings,
}) => (
  <section className="mt-12 sm:mt-16" aria-labelledby="chronology-heading">
    <div className="max-w-2xl border-b border-hairline pb-4">
      <h2 id="chronology-heading" className="font-display text-3xl font-semibold text-ink">
        {t(strings, "story.public_chronology")}
      </h2>
    </div>

    <ol className="mt-8 space-y-10">
      {trend.journey.map((step, index) => {
        const title = pickLocalizedText(step.title, lang, config.default_locale);
        const description = step.description
          ? pickLocalizedText(step.description, lang, config.default_locale)
          : null;
        const country = step.country ? getCountryName(step.country, lang) : null;
        const platform = getPlatformDisplayName(step.platform, config.platforms, strings);
        const source = step.sources[0];

        return (
          <li key={step.id} className="grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6">
            <div className="pt-2 font-mono-tabular text-xs text-ink-muted">
              {index === 0 && (
                <p className="mb-1 font-semibold uppercase tracking-[0.06em] text-lapis-ink">
                  {t(strings, "story.public_first_trace")}
                </p>
              )}
              <time dir="ltr">{step.published}</time>
              {country && <p className="mt-1">{country}</p>}
            </div>

            <MediaFacade
              title={title}
              platformId={step.platform}
              platformName={platform}
              platforms={config.platforms}
              url={step.url}
              availability={step.availability}
              archiveUrl={step.archive_url}
              media={step.media}
              fallbackCoverUrl={resolveTrendCoverUrl(trend.id, step.media?.thumbnail_url)}
              strings={strings}
              isRtl={lang === "ar"}
              density="compact"
            >
              <p className="font-mono-tabular text-[11px] text-white/75">{platform}</p>
              <h3 className="mt-1 font-display text-xl font-semibold leading-snug text-white sm:text-2xl">
                {title}
              </h3>
              {description && (
                <details className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
                  <summary className="cursor-pointer text-xs font-medium text-blue-200 underline underline-offset-4 hover:text-white">
                    {t(strings, "story.public_context")}
                  </summary>
                  <p className="mt-2">{description}</p>
                </details>
              )}
              {source && (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-200 underline underline-offset-4 transition-colors hover:text-white"
                >
                  <span>{source.publisher || t(strings, "story.source")}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </MediaFacade>
          </li>
        );
      })}
    </ol>
  </section>
);
