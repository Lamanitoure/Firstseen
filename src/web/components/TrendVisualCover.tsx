import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { IndexPreviewSlide } from "../../core/export";
import { getCountryName, pickLocalizedText } from "../../core/iso";
import { t } from "../i18n";
import {
  isYouTubeLetterboxedThumb,
  selectCarouselSlideUrl,
  wrapSlideIndex,
} from "../utils/carousel";
import { resolveTrendCoverUrl } from "../utils/coverArt";

interface TrendVisualCoverProps {
  trendId: string;
  title: string;
  kindLabel: string;
  firstDate: string | null;
  firstCountryLabel: string;
  fallbackThumbnailUrl?: string | null;
  hasConflict?: boolean;
  slides?: IndexPreviewSlide[];
  activeSlideIdx?: number;
  lang?: string;
  defaultLocale?: string;
  strings?: Record<string, string>;
  trendHref?: string;
  onOpenTrend?: () => void;
  onChangeSlide?: (idx: number) => void;
}

export const TrendVisualCover: React.FC<TrendVisualCoverProps> = ({
  trendId,
  title,
  kindLabel,
  firstDate,
  firstCountryLabel,
  fallbackThumbnailUrl,
  hasConflict = false,
  slides,
  activeSlideIdx = 0,
  lang = "en",
  defaultLocale = "en",
  strings = {},
  trendHref,
  onOpenTrend,
  onChangeSlide,
}) => {
  const [failedSlides, setFailedSlides] = useState<Set<number>>(() => new Set());

  const resolvedSlides: IndexPreviewSlide[] =
    slides && slides.length > 0
      ? slides
      : [
          {
            step_id: "c1",
            published: firstDate ?? "",
            country: null,
            platform: "",
            title: { [defaultLocale]: title },
            thumbnail_url: fallbackThumbnailUrl ?? null,
          },
        ];

  const total = resolvedSlides.length;
  const safeIdx = Math.min(Math.max(0, activeSlideIdx), total - 1);
  const currentSlide = resolvedSlides[safeIdx];
  const canSlide = total > 1 && Boolean(onChangeSlide);

  const slideCountryLabel = currentSlide.country
    ? getCountryName(currentSlide.country, lang)
    : safeIdx === 0
      ? firstCountryLabel
      : "";
  const slideStepTitle = pickLocalizedText(
    currentSlide.title,
    lang,
    defaultLocale
  );

  const counterLabel = `${String(safeIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const isRtl = lang === "ar";

  const trackContent = (
    <div className="h-full w-full overflow-hidden" dir="ltr">
      <div
        className="flex h-full transition-transform duration-300 ease-out will-change-transform"
        style={{ transform: `translate3d(-${safeIdx * 100}%, 0, 0)` }}
      >
        {resolvedSlides.map((slide, idx) => {
          const isFailed = failedSlides.has(idx);
          const slideThumb = slide.thumbnail_url ?? fallbackThumbnailUrl;
          const imgSrc = selectCarouselSlideUrl(
            idx,
            slideThumb,
            resolveTrendCoverUrl(trendId, slideThumb),
            isFailed
          );
          const cropYouTube =
            idx > 0 && isYouTubeLetterboxedThumb(slide.thumbnail_url);

          return (
            <div key={`${slide.step_id}-${idx}`} className="h-full w-full shrink-0">
              {!isFailed ? (
                <img
                  src={imgSrc}
                  alt={idx === 0 ? title : `${title} — ${slide.step_id.toUpperCase()}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedSlides((prev) => {
                      const next = new Set(prev);
                      next.add(idx);
                      return next;
                    })
                  }
                  className={`h-full w-full object-cover transition-transform duration-300 ${
                    cropYouTube
                      ? "scale-[1.16] group-hover:scale-[1.19]"
                      : idx === 0 && trendId === "jerusalema-dance-challenge"
                        ? "scale-[1.09] group-hover:scale-[1.12]"
                        : "group-hover:scale-[1.03]"
                  }`}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-stage via-stage-elevated to-lapis/40 p-4 text-stage-ink"
                >
                  <span className="font-mono-tabular text-[11px] text-lapis-bright">
                    {idx === 0 ? `t₀ · ${kindLabel}` : slide.step_id.toUpperCase()}
                  </span>
                  <span className="font-display text-lg font-semibold leading-snug">
                    {title}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="relative aspect-4/3 w-full overflow-hidden bg-stage">
      {trendHref && onOpenTrend ? (
        <a
          href={trendHref}
          onClick={(e) => {
            e.preventDefault();
            onOpenTrend();
          }}
          aria-label={title}
          className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lapis-bright"
        >
          {trackContent}
        </a>
      ) : (
        trackContent
      )}

      {/* Measured contrast scrim for crisp top controls and bottom trace caption */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stage/95 via-stage/25 to-stage/30"
      />

      {canSlide && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-3 py-2.5"
        >
          <span
            dir="ltr"
            className="border border-stage-border bg-stage/80 px-2 py-0.5 font-mono-tabular text-[11px] text-stage-ink backdrop-blur-[2px]"
          >
            {counterLabel}
          </span>

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeSlide?.(wrapSlideIndex(safeIdx, -1, total))}
              aria-label={`${t(strings, "carousel.prev", "Previous slide")}: ${title}`}
              className="flex h-7 w-7 cursor-pointer items-center justify-center border border-stage-border bg-stage/85 text-stage-ink transition-colors hover:border-lapis-bright hover:bg-stage focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis-bright"
            >
              <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onChangeSlide?.(wrapSlideIndex(safeIdx, 1, total))}
              aria-label={`${t(strings, "carousel.next", "Next slide")}: ${title}`}
              className="flex h-7 w-7 cursor-pointer items-center justify-center border border-stage-border bg-stage/85 text-stage-ink transition-colors hover:border-lapis-bright hover:bg-stage focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis-bright"
            >
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom origin / step trace caption + clickable segment progress bar */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-1.5 px-3.5 pb-2.5 pt-3 text-stage-ink"
      >
        {safeIdx > 0 && slideStepTitle && (
          <p className="truncate text-xs font-medium text-stage-ink/95">
            {slideStepTitle}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px]">
          <span className="flex min-w-0 items-center gap-2 truncate">
            <span
              aria-hidden="true"
              className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                hasConflict ? "bg-ochre-bright" : "bg-lapis-bright"
              }`}
            />
            <span className="font-semibold text-lapis-bright">
              {safeIdx === 0 ? "t₀" : currentSlide.step_id.toUpperCase()}
            </span>
            {(currentSlide.published || firstDate) && (
              <span className="truncate">{currentSlide.published || firstDate}</span>
            )}
            {slideCountryLabel && (
              <>
                <span aria-hidden="true" className="text-stage-muted">
                  ·
                </span>
                <span className="truncate">{slideCountryLabel}</span>
              </>
            )}
          </span>
          <span className="shrink-0 text-stage-muted">{kindLabel}</span>
        </div>

        {canSlide && (
          <div
            className="pointer-events-auto grid gap-1 pt-0.5"
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
          >
            {resolvedSlides.map((slide, idx) => (
              <button
                key={`${slide.step_id}-bar-${idx}`}
                type="button"
                onClick={() => onChangeSlide?.(idx)}
                aria-label={`${title} — ${idx + 1}/${total}`}
                aria-pressed={idx === safeIdx}
                className="group/seg cursor-pointer py-1 focus:outline-none"
              >
                <span
                  className={`block h-[2.5px] w-full transition-colors ${
                    idx === safeIdx
                      ? "bg-lapis-bright"
                      : "bg-stage-ink/30 group-hover/seg:bg-stage-ink/70"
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
