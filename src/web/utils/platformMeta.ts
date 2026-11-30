import type { PlatformConfig } from "../../schema/config.schema";

export function detectPlatformFromUrl(
  rawUrl: string,
  platforms: PlatformConfig[]
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let host: string;
  try {
    const parsed = new URL(trimmed);
    host = parsed.hostname.toLowerCase();
  } catch {
    return null;
  }

  for (const platform of platforms) {
    const matches = platform.hosts.some((candidate) => {
      const normalized = candidate.toLowerCase();
      return host === normalized || host.endsWith(`.${normalized}`);
    });
    if (matches) {
      return platform.id;
    }
  }

  return null;
}

export function getPlatformDisplayName(
  platformId: string,
  platforms: PlatformConfig[]
): string {
  return platforms.find((p) => p.id === platformId)?.name ?? platformId;
}
