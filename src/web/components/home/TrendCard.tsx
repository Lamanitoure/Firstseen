import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { IndexEntry } from "../../../core/export";
import { getCountryName, pickLocalizedText, pickOriginalText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, RouteState } from "../../types";
import {
  findSlideIndexForCountry,
  normalizeTrendPreviewSlides,
} from "../../utils/carousel";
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
  const currentSlide = slides[safeSlideIdx];
  const activeSlideCountry = currentSlide?.country?.toUpperCase() ?? null;

  const title = pickOriginalText(trend.names, trend.name_origin_locale);
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  const slideCountryName = currentSlide?.country
    ? getCountryName(currentSlide.country, lang)
    : trend.first_country
      ? getCountryName(trend.first_country, lang)
      : "";
  const slideDate = currentSlide?.published || trend.first_date;
  const slideStepTitle = pickLocalizedText(
    currentSlide.title,
    lang,
    config.default_locale
  );
  const kindLabel = t(strings, `kind.${trend.kind}`, trend.kind);
  const pathCodes =
    trend.country_path && trend.country_path.length > 0
      ? trend.country_path
      : trend.countries;
  const trendHref = `/${lang}/trend/${trend.id}/`;
  const openTrend = () => onNavigate({ view: "trend", lang, trendId: trend.id });

  const glassOverlay = (
    <div>
      <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px] text-white/75">
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {safeSlideIdx === 0 && (
            <span className="font-semibold text-blue-300">t₀</span>
          )}
          {slideDate && <span dir="ltr">{slideDate}</span>}
          {slideCountryName && (
            <>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="truncate">{slideCountryName}</span>
            </>
          )}
        </span>
        <span className="shrink-0 text-white/65">{kindLabel}</span>
      </div>

      <h3 className="mt-1.5 font-display text-xl font-semibold leading-tight text-white sm:text-2xl">
        <a
          href={trendHref}
          onClick={(e) => {
            e.preventDefault();
            openTrend();
          }}
          className="pointer-events-auto line-clamp-2 transition-colors duration-150 hover:text-blue-200 focus:outline-none focus-visible:underline"
        >
          {title}
        </a>
      </h3>

      {safeSlideIdx > 0 && slideStepTitle ? (
        <p className="mt-1.5 truncate text-xs font-medium text-blue-200">
          {slideStepTitle}
        </p>
      ) : (
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-white/75">
          {summary}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-2.5">
        {pathCodes.length > 0 && (
          <div
            className="pointer-events-auto flex items-center gap-1.5 overflow-hidden font-mono-tabular text-[11px]"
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
                      className="h-px w-3 shrink-0 bg-white/30"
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
                        ? "cursor-pointer hover:text-white"
                        : "cursor-default"
                    } ${isActiveStop ? "font-semibold text-white" : "text-white/65"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-1.5 w-1.5 rounded-full transition-transform ${
                        isActiveStop
                          ? "scale-125 bg-blue-300 ring-2 ring-blue-300/30"
                          : trend.has_conflict && stopIdx === pathCodes.length - 1
                            ? "bg-orange-400"
                            : "bg-white/45"
                      }`}
                    />
                    <span>{code}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        )}

        {trend.has_conflict ? (
          <span className="font-sans text-[11px] font-semibold text-orange-300">
            {t(strings, "home.conflict_flag")}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-white/75">
            <span>
              {trend.steps_count} {t(strings, "home.steps_count")}
            </span>
            <ArrowRight
              className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5 rtl:rotate-180"
              aria-hidden="true"
            />
          </span>
        )}
      </div>
    </div>
  );

  return (
    <article
      style={{
        "--stagger-delay": `${Math.min(index * 55, 220)}ms`,
      } as React.CSSProperties}
      className="animate-step-reveal group transition-transform duration-200 ease-out hover:-translate-y-1"
    >
      <TrendVisualCover
        trendId={trend.id}
        title={title}
        kindLabel={kindLabel}
        firstDate={trend.first_date}
        fallbackThumbnailUrl={trend.thumbnail_url}
        slides={slides}
        activeSlideIdx={safeSlideIdx}
        lang={lang}
        defaultLocale={config.default_locale}
        strings={strings}
        trendHref={trendHref}
        onOpenTrend={openTrend}
        onChangeSlide={setActiveSlideIdx}
        footerOverlay={glassOverlay}
      />
    </article>
  );
};
