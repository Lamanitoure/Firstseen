import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { IndexEntry } from "../../../core/export";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, RouteState } from "../../types";
import {
  findSlideIndexForCountry,
  normalizeTrendPreviewSlides,
} from "../../utils/carousel";
import { getPlatformDisplayName } from "../../utils/platformMeta";
import { TrendVisualCover } from "../TrendVisualCover";

interface TrendCardProps {
  trend: IndexEntry;
  index?: number;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

export const TrendCard: React.FC<TrendCardProps> = ({
  trend,
  index = 0,
  lang,
  config,
  strings,
  onNavigate,
}) => {
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const slides = normalizeTrendPreviewSlides(trend);
  const safeSlideIdx = Math.min(Math.max(0, activeSlideIdx), slides.length - 1);
  const activeSlideCountry = slides[safeSlideIdx]?.country?.toUpperCase() ?? null;

  const title = pickLocalizedText(trend.names, lang, config.default_locale);
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  const firstCountryName = trend.first_country
    ? getCountryName(trend.first_country, lang)
    : "";
  const kindLabel = t(strings, `kind.${trend.kind}`, trend.kind);
  const pathCodes =
    trend.country_path && trend.country_path.length > 0
      ? trend.country_path
      : trend.countries;
  const platformNames = trend.platforms
    .map((pid) => getPlatformDisplayName(pid, config.platforms))
    .join(" · ");
  const trendHref = `/${lang}/trend/${trend.id}/`;
  const openTrend = () => onNavigate({ view: "trend", lang, trendId: trend.id });

  return (
    <article
      style={{
        "--stagger-delay": `${Math.min(index * 55, 220)}ms`,
      } as React.CSSProperties}
      className="animate-step-reveal group flex flex-col overflow-hidden border border-hairline bg-surface transition-all duration-200 ease-out hover:-translate-y-1 hover:border-ink/40 hover:shadow-[0_14px_30px_-14px_rgba(17,19,24,0.16)]"
    >
      <TrendVisualCover
        trendId={trend.id}
        title={title}
        kindLabel={kindLabel}
        firstDate={trend.first_date}
        firstCountryLabel={firstCountryName}
        fallbackThumbnailUrl={trend.thumbnail_url}
        hasConflict={trend.has_conflict}
        slides={slides}
        activeSlideIdx={safeSlideIdx}
        lang={lang}
        defaultLocale={config.default_locale}
        strings={strings}
        trendHref={trendHref}
        onOpenTrend={openTrend}
        onChangeSlide={setActiveSlideIdx}
      />

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <h3 className="font-display text-xl font-semibold leading-snug text-ink sm:text-2xl">
            <a
              href={trendHref}
              onClick={(e) => {
                e.preventDefault();
                openTrend();
              }}
              className="transition-colors duration-150 group-hover:text-lapis focus:outline-none focus-visible:underline"
            >
              {title}
            </a>
          </h3>

          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {summary}
          </p>
        </div>

        <div className="mt-5 space-y-3 border-t border-hairline pt-3.5">
          {pathCodes.length > 0 && (
            <div
              className="flex items-center gap-1.5 overflow-hidden font-mono-tabular text-[11px] text-ink"
              dir="ltr"
            >
              {pathCodes.slice(0, 5).map((code, stopIdx) => {
                const targetSlideIdx = findSlideIndexForCountry(slides, code);
                const isActiveStop = activeSlideCountry === code.toUpperCase();
                return (
                  <React.Fragment key={code}>
                    {stopIdx > 0 && (
                      <span
                        aria-hidden="true"
                        className="h-[1.5px] w-4 shrink-0 bg-lapis/40 transition-colors duration-200 group-hover:bg-lapis"
                      />
                    )}
                    <button
                      type="button"
                      disabled={targetSlideIdx < 0}
                      onClick={() => {
                        if (targetSlideIdx >= 0) {
                          setActiveSlideIdx(targetSlideIdx);
                        }
                      }}
                      aria-pressed={isActiveStop}
                      className={`inline-flex shrink-0 items-center gap-1 transition-colors ${
                        targetSlideIdx >= 0
                          ? "cursor-pointer hover:text-lapis"
                          : "cursor-default"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-1.5 w-1.5 rounded-full transition-transform ${
                          isActiveStop
                            ? "scale-125 bg-lapis ring-2 ring-lapis/25"
                            : stopIdx === 0
                              ? "bg-lapis"
                              : trend.has_conflict && stopIdx === pathCodes.length - 1
                                ? "bg-ochre"
                                : "bg-ink/45"
                        }`}
                      />
                      <span
                        className={
                          isActiveStop || stopIdx === 0
                            ? "font-semibold text-lapis"
                            : ""
                        }
                      >
                        {code}
                      </span>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-ink-muted">
            <span className="truncate">
              {platformNames}
              {platformNames ? " · " : ""}
              {trend.steps_count} {t(strings, "home.steps_count")}
            </span>

            {trend.has_conflict ? (
              <span className="font-sans text-xs font-semibold text-ochre">
                {t(strings, "home.conflict_flag")}
              </span>
            ) : (
              <ArrowRight
                className="h-3.5 w-3.5 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-lapis rtl:rotate-180"
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
