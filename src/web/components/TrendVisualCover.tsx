import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { IndexPreviewSlide } from "../../core/export";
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
  fallbackThumbnailUrl?: string | null;
  slides?: IndexPreviewSlide[];
  activeSlideIdx?: number;
  lang?: string;
  defaultLocale?: string;
  strings?: Record<string, string>;
  trendHref?: string;
  onOpenTrend?: () => void;
  onChangeSlide?: (idx: number) => void;
  footerOverlay?: React.ReactNode;
}

export const TrendVisualCover: React.FC<TrendVisualCoverProps> = ({
  trendId,
  title,
  kindLabel,
  firstDate,
  fallbackThumbnailUrl,
  slides,
  activeSlideIdx = 0,
  lang = "en",
  defaultLocale = "en",
  strings = {},
  trendHref,
  onOpenTrend,
  onChangeSlide,
  footerOverlay,
}) => {
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());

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
  const canSlide = total > 1 && Boolean(onChangeSlide);
  const isRtl = lang === "ar";

  const trackContent = (
    <div className="h-full w-full overflow-hidden" dir="ltr">
      <div
        className="flex h-full transition-transform duration-300 ease-out will-change-transform"
        style={{ transform: `translate3d(-${safeIdx * 100}%, 0, 0)` }}
      >
        {resolvedSlides.map((slide, idx) => {
          const slideThumb = slide.thumbnail_url ?? fallbackThumbnailUrl;
          const fallbackCover = resolveTrendCoverUrl(trendId);
          const slideThumbFailed = Boolean(slideThumb && failedUrls.has(slideThumb));
          const imgSrc = selectCarouselSlideUrl(
            idx,
            slideThumb,
            fallbackCover,
            slideThumbFailed
          );
          const showFallbackCard = failedUrls.has(imgSrc);
          const cropYouTube =
            idx > 0 && !slideThumbFailed && isYouTubeLetterboxedThumb(slide.thumbnail_url);

          return (
            <div
              key={`${slide.step_id}-${idx}`}
              className="h-full w-full shrink-0 overflow-hidden"
            >
              {!showFallbackCard ? (
                <img
                  src={imgSrc}
                  alt={idx === 0 ? title : `${title} — ${slide.step_id.toUpperCase()}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedUrls((prev) => {
                      if (prev.has(imgSrc)) return prev;
                      const next = new Set(prev);
                      next.add(imgSrc);
                      return next;
                    })
                  }
                  className={`h-full w-full object-cover transition-transform duration-500 ease-out ${
                    cropYouTube
                      ? "scale-[1.16] group-hover:scale-[1.2]"
                      : idx === 0 && trendId === "jerusalema-dance-challenge"
                        ? "scale-[1.09] group-hover:scale-[1.13]"
                        : "group-hover:scale-[1.04]"
                  }`}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-stage via-stage-elevated to-lapis/40 p-5 text-stage-ink"
                >
                  <span className="font-mono-tabular text-xs text-blue-300">
                    {idx === 0 ? `t₀ · ${kindLabel}` : kindLabel}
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
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-stage shadow-[0_16px_36px_-18px_rgba(17,19,24,0.34)]">
      {trendHref && onOpenTrend ? (
        <a
          href={trendHref}
          onClick={(e) => {
            e.preventDefault();
            onOpenTrend();
          }}
          aria-label={title}
          className="absolute inset-0 z-0 block focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lapis-bright"
        >
          {trackContent}
        </a>
      ) : (
        <div className="absolute inset-0 z-0">{trackContent}</div>
      )}

      {/* Subtle atmospheric contrast scrim supporting the frosted glass panel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-black/85 via-black/30 to-black/10"
      />

      {/* Hover-revealed circular glass carousel arrows (discoverable on touch & focus) */}
      {canSlide && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          className="pointer-events-none absolute inset-x-3 top-[30%] z-20 flex -translate-y-1/2 items-center justify-between"
        >
          <button
            type="button"
            onClick={() => onChangeSlide?.(wrapSlideIndex(safeIdx, -1, total))}
            aria-label={`${t(strings, "carousel.prev", "Previous slide")}: ${title}`}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onChangeSlide?.(wrapSlideIndex(safeIdx, 1, total))}
            aria-label={`${t(strings, "carousel.next", "Next slide")}: ${title}`}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bottom Frosted Glassmorphism Overlay Panel */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 border-t border-white/15 bg-black/40 px-4 pb-4 pt-3 text-white backdrop-blur-md"
      >
        {canSlide && (
          <div
            className="pointer-events-auto mb-2.5 grid gap-1.5"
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
                  className={`block h-[2px] w-full rounded-full transition-colors ${
                    idx === safeIdx
                      ? "bg-white"
                      : "bg-white/30 group-hover/seg:bg-white/65"
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        {footerOverlay}
      </div>
    </div>
  );
};
