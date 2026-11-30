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

export function resolvePlatformForUrlInput(
  rawUrl: string,
  currentPlatform: string,
  platforms: PlatformConfig[]
): string {
  const detected = detectPlatformFromUrl(rawUrl, platforms);
  if (detected) return detected;

  const trimmed = rawUrl.trim();
  if (!trimmed) return currentPlatform;

  try {
    const parsed = new URL(trimmed);
    const hasHttpScheme =
      parsed.protocol === "https:" || parsed.protocol === "http:";
    if (
      hasHttpScheme &&
      parsed.hostname.includes(".") &&
      platforms.some((p) => p.id === "web")
    ) {
      return "web";
    }
  } catch {
    return currentPlatform;
  }

  return currentPlatform;
}

export function sortPlatformsForContribution(
  platforms: PlatformConfig[]
): PlatformConfig[] {
  return [...platforms].sort((a, b) => {
    if (a.id === "web" && b.id !== "web") return 1;
    if (b.id === "web" && a.id !== "web") return -1;
    return a.name.localeCompare(b.name);
  });
}

export function getPlatformDisplayName(
  platformId: string,
  platforms: PlatformConfig[],
  strings?: Record<string, string>
): string {
  const localized = strings?.[`platform.${platformId}`];
  if (localized && localized.trim()) {
    return localized;
  }
  return platforms.find((p) => p.id === platformId)?.name ?? platformId;
}
