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
  strings,
}) => {
  const [loaded, setLoaded] = useState(false);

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

  return (
    <div className="border border-hairline bg-stone-warm/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-ink-muted">
        <span>
          {platformName}
          {mediaTypeLabel ? ` · ${mediaTypeLabel}` : ""}
          {durationFormatted ? ` · ${durationFormatted}` : ""}
        </span>
        <span className={isUnavailable ? "font-medium text-ochre" : "font-medium text-forest"}>
          {availabilityLabel}
        </span>
      </div>

      {loaded && resolvedEmbedUrl ? (
        <div className="mt-3 aspect-video w-full overflow-hidden border border-hairline bg-ink">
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
        <div className="mt-3 aspect-video w-full overflow-hidden border border-hairline bg-ink">
          <video controls preload="none" className="h-full w-full" src={media.video_url} />
        </div>
      ) : (
        <div className="mt-3 flex flex-col justify-between gap-3 border-t border-hairline pt-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            {media?.thumbnail_url && (
              <img
                src={media.thumbnail_url}
                alt={title}
                loading="lazy"
                className="mb-3 max-h-40 w-auto border border-hairline object-cover"
              />
            )}
            <p className="text-xs text-ink-muted">
              {isUnavailable
                ? t(strings, "story.media_unavailable")
                : t(strings, "story.media_privacy")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canPlayInline && (
              <button
                type="button"
                onClick={() => setLoaded(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-ink bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:border-lapis hover:bg-lapis"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(strings, "story.load_media")}</span>
              </button>
            )}

            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
            >
              <span>{t(strings, "story.open_original")}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>

            {archiveUrl && (
              <a
                href={archiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border border-lapis/40 bg-white px-3 py-1.5 text-xs font-medium text-lapis transition-colors hover:border-lapis"
              >
                <Archive className="h-3 w-3" aria-hidden="true" />
                <span>{t(strings, "story.open_archive")}</span>
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
