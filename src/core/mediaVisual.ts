import { resolvePlatformThumbnailUrl } from "./normalize";
import type { PlatformConfig } from "../schema/config.schema";
import type { Media } from "../schema/trend.schema";

/**
 * Selects an approved visual without scraping a social network. A platform
 * thumbnail is the default; a curator may explicitly prefer an illustration.
 */
export function resolveMediaVisualUrl(
  media: Media | undefined,
  contentUrl: string,
  platformId: string,
  platforms: PlatformConfig[]
): string | null {
  const visual = media?.visual;
  const platformThumbnail =
    visual?.platform_thumbnail_url ??
    media?.thumbnail_url ??
    resolvePlatformThumbnailUrl(contentUrl, platformId, platforms);

  if (visual?.preferred === "illustration" && visual.illustration_url) {
    return visual.illustration_url;
  }

  return platformThumbnail ?? visual?.illustration_url ?? null;
}
