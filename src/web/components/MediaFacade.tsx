import React, { useMemo, useState } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
} from "lucide-react";
import { resolveMediaVisualUrl } from "../../core/mediaVisual";
import { resolvePlatformEmbedUrl } from "../../core/normalize";
import type { PlatformConfig } from "../../schema/config.schema";
import type { Media } from "../../schema/trend.schema";
import { t } from "../i18n";
import { isYouTubeLetterboxedThumb } from "../utils/carousel";

interface MediaFacadeProps {
  title: string;
  platformId: string;
  platformName: string;
  platforms: PlatformConfig[];
  url: string;
  availability: string;
  archiveUrl?: string;
  media?: Media;
  fallbackCoverUrl?: string;
  strings: Record<string, string>;
  isHighlighted?: boolean;
  density?: "standard" | "compact";
  showStepNav?: boolean;
  isRtl?: boolean;
  onPrevStep?: () => void;
  onNextStep?: () => void;
  children?: React.ReactNode;
}

export const MediaFacade: React.FC<MediaFacadeProps> = ({
  title,
  platformId,
  platformName,
  platforms,
  url,
  availability,
  archiveUrl,
  media,
  fallbackCoverUrl,
  strings,
  isHighlighted = false,
  density = "standard",
  showStepNav = false,
  isRtl = false,
  onPrevStep,
  onNextStep,
  children,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());

  const availabilityLabel = t(
    strings,
    `availability.${availability}`,
    availability
  );
  const mediaTypeLabel = media?.type
    ? t(strings, `media.type.${media.type}`, media.type)
    : null;
  const isUnavailable =
    availability === "deleted" ||
    availability === "private" ||
    availability === "geo_blocked";

  const resolvedEmbedUrl = useMemo(() => {
    if (media?.embed_url) return media.embed_url;
    return resolvePlatformEmbedUrl(url, platformId, platforms);
  }, [media?.embed_url, url, platformId, platforms]);

  const resolvedVisualUrl = useMemo(
    () => resolveMediaVisualUrl(media, url, platformId, platforms),
    [media, url, platformId, platforms]
  );

  const canPlayInline =
    Boolean(resolvedEmbedUrl || media?.video_url) && !isUnavailable;

  const durationFormatted =
    media?.duration_sec !== undefined
      ? `${Math.floor(media.duration_sec / 60)}:${String(
          media.duration_sec % 60
        ).padStart(2, "0")}`
      : null;

  const visualSrc =
    resolvedVisualUrl && !failedUrls.has(resolvedVisualUrl)
      ? resolvedVisualUrl
      : fallbackCoverUrl && !failedUrls.has(fallbackCoverUrl)
        ? fallbackCoverUrl
        : null;
  const cropYouTube = isYouTubeLetterboxedThumb(visualSrc);

  const actionsBar = (
    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {!loaded && canPlayInline && (
          <button
            type="button"
            onClick={() => setLoaded(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-lapis px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "story.load_media")}</span>
          </button>
        )}

        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
        >
          <span>{t(strings, "story.open_original")}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>

        {archiveUrl && (
          <a
            href={archiveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-300/35 bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-200 backdrop-blur-sm transition-colors hover:bg-white/20"
          >
            <Archive className="h-3 w-3" aria-hidden="true" />
            <span>{t(strings, "story.open_archive")}</span>
          </a>
        )}
      </div>

      {!loaded && isUnavailable && (
        <span className="font-mono-tabular text-[11px] text-orange-300">
          {t(strings, "story.media_unavailable")}
        </span>
      )}
    </div>
  );

  if (loaded && (resolvedEmbedUrl || media?.video_url)) {
    return (
      <div
        className={`overflow-hidden rounded-2xl bg-stage text-white shadow-[0_14px_34px_-18px_rgba(17,19,24,0.3)] ${
          isHighlighted ? "ring-2 ring-lapis/60" : "border border-white/10"
        }`}
      >
        <div className="aspect-video w-full overflow-hidden bg-black">
          {resolvedEmbedUrl ? (
            <iframe
              src={resolvedEmbedUrl}
              title={title}
              className="h-full w-full"
              sandbox="allow-scripts allow-same-origin allow-presentation"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              controls
              preload="none"
              className="h-full w-full"
              src={media?.video_url}
            />
          )}
        </div>
        <div className="border-t border-white/10 bg-stage-elevated p-5">
          {children}
          {actionsBar}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group/card relative flex w-full flex-col justify-end overflow-hidden rounded-2xl bg-stage text-white shadow-[0_16px_38px_-18px_rgba(17,19,24,0.34)] ${
        density === "compact" ? "min-h-[300px] sm:min-h-[340px]" : "min-h-[430px] sm:min-h-[470px]"
      } ${
        isHighlighted ? "ring-2 ring-lapis/70" : ""
      }`}
    >
      {visualSrc ? (
        <img
          src={visualSrc}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            setFailedUrls((prev) => {
              if (prev.has(visualSrc)) return prev;
              const next = new Set(prev);
              next.add(visualSrc);
              return next;
            });
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-transform duration-500 ${
            cropYouTube
              ? "scale-[1.16] group-hover/card:scale-[1.19]"
              : "group-hover/card:scale-[1.03]"
          }`}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-stage via-stage-elevated to-lapis/30"
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/25"
      />

      {/* Quiet unboxed top platform / status readout */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="pointer-events-none relative z-10 mb-auto flex items-center justify-between gap-3 px-5 pt-4 font-mono-tabular text-[11px] text-white/85 drop-shadow"
      >
        <span>
          {platformName}
          {mediaTypeLabel ? ` · ${mediaTypeLabel}` : ""}
          {durationFormatted ? ` · ${durationFormatted}` : ""}
        </span>
        <span
          className={
            isUnavailable ? "font-medium text-orange-300" : "font-medium text-emerald-300"
          }
        >
          {availabilityLabel}
        </span>
      </div>

      {/* Hover-revealed circular glass Prev/Next buttons for Focus Carousel */}
      {showStepNav && onPrevStep && onNextStep && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          className="pointer-events-none absolute inset-x-3.5 top-[28%] z-20 flex -translate-y-1/2 items-center justify-between"
        >
          <button
            type="button"
            onClick={onPrevStep}
            aria-label={t(strings, "story.prev_step")}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover/card:opacity-100 md:group-focus-within/card:opacity-100"
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onNextStep}
            aria-label={t(strings, "story.next_step")}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover/card:opacity-100 md:group-focus-within/card:opacity-100"
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bottom Frosted Glass Panel */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="relative z-10 border-t border-white/15 bg-black/45 px-5 pb-4 pt-3.5 backdrop-blur-md"
      >
        {children}
        {actionsBar}
      </div>
    </div>
  );
};
