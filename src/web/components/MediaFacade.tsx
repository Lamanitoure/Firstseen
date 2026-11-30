import React, { useMemo, useState } from "react";
import { Archive, ExternalLink, Play } from "lucide-react";
import { resolvePlatformEmbedUrl } from "../../core/normalize";
import type { PlatformConfig } from "../../schema/config.schema";
import type { Media } from "../../schema/trend.schema";
import { t } from "../i18n";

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
}) => {
  const [loaded, setLoaded] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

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

  const canPlayInline =
    Boolean(resolvedEmbedUrl || media?.video_url) && !isUnavailable;

  const durationFormatted =
    media?.duration_sec !== undefined
      ? `${Math.floor(media.duration_sec / 60)}:${String(
          media.duration_sec % 60
        ).padStart(2, "0")}`
      : null;

  const visualSrc =
    media?.thumbnail_url && !thumbFailed
      ? media.thumbnail_url
      : fallbackCoverUrl ?? null;

  return (
    <div className="overflow-hidden border border-hairline bg-stage text-stage-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stage-border px-4 py-2 font-mono-tabular text-xs text-stage-muted">
        <span>
          {platformName}
          {mediaTypeLabel ? ` · ${mediaTypeLabel}` : ""}
          {durationFormatted ? ` · ${durationFormatted}` : ""}
        </span>
        <span
          className={
            isUnavailable
              ? "font-medium text-ochre-bright"
              : "font-medium text-forest-bright"
          }
        >
          {availabilityLabel}
        </span>
      </div>

      {loaded && resolvedEmbedUrl ? (
        <div className="aspect-video w-full overflow-hidden bg-stage">
          <iframe
            src={resolvedEmbedUrl}
            title={title}
            className="h-full w-full"
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : loaded && media?.video_url ? (
        <div className="aspect-video w-full overflow-hidden bg-stage">
          <video
            controls
            preload="none"
            className="h-full w-full"
            src={media.video_url}
          />
        </div>
      ) : (
        <div className="relative aspect-video w-full overflow-hidden bg-stage-elevated">
          {visualSrc && (
            <img
              src={visualSrc}
              alt={title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => {
                if (media?.thumbnail_url && !thumbFailed) {
                  setThumbFailed(true);
                }
              }}
              className="h-full w-full object-cover"
            />
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stage/95 via-stage/35 to-transparent"
          />

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {canPlayInline && (
                <button
                  type="button"
                  onClick={() => setLoaded(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap bg-lapis px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t(strings, "story.load_media")}</span>
                </button>
              )}

              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap border border-stage-border bg-stage/90 px-3 py-1.5 text-xs font-medium text-stage-ink transition-colors hover:border-stage-muted"
              >
                <span>{t(strings, "story.open_original")}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>

              {archiveUrl && (
                <a
                  href={archiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap border border-lapis-bright/40 bg-stage/90 px-3 py-1.5 text-xs font-medium text-lapis-bright transition-colors hover:border-lapis-bright"
                >
                  <Archive className="h-3 w-3" aria-hidden="true" />
                  <span>{t(strings, "story.open_archive")}</span>
                </a>
              )}
            </div>

            <span className="font-mono-tabular text-[11px] text-stage-muted">
              {isUnavailable
                ? t(strings, "story.media_unavailable")
                : t(strings, "story.media_privacy")}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
