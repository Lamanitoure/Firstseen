import type { PlatformConfig } from "../schema/config.schema";

/**
 * Normalize a raw URL into canonical host + path (plus preserved significant query params),
 * applying platform rules declared in data/config.yaml. Returns null for invalid URLs.
 */
export function normalizeUrl(
  raw: unknown,
  platforms: PlatformConfig[] = []
): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  let text = String(raw).trim();
  if (!text || /\s/.test(text)) {
    return null;
  }
  if (!text.includes("://")) {
    text = `https://${text}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return null;
  }

  let host = parsed.hostname ? parsed.hostname.toLowerCase() : "";
  if (!host) {
    return null;
  }
  if (host.startsWith("www.")) {
    host = host.slice(4);
  }
  if (!host.includes(".")) {
    return null;
  }

  let pathname = parsed.pathname || "";
  const searchParams = new URLSearchParams(parsed.search);

  const matchedPlatform = findMatchingPlatform(host, platforms);
  const keptQueryPairs: string[] = [];

  if (matchedPlatform) {
    const rules = matchedPlatform.canonical_rules;
    for (const prefix of rules.strip_prefixes) {
      if (host.startsWith(prefix)) {
        host = host.slice(prefix.length);
      }
    }
    if (rules.alias_hosts[host]) {
      host = rules.alias_hosts[host];
    }

    if (
      rules.short_host &&
      host === rules.short_host &&
      rules.short_target_host &&
      rules.short_target_path &&
      rules.short_target_param
    ) {
      const shortId = pathname.replace(/^\/+|\/+$/g, "");
      if (shortId) {
        host = rules.short_target_host;
        pathname = rules.short_target_path;
        searchParams.set(rules.short_target_param, shortId);
      }
    }

    for (const paramKey of [...rules.keep_query_params].sort()) {
      const value = searchParams.get(paramKey);
      if (value) {
        keptQueryPairs.push(`${paramKey}=${value}`);
      }
    }
  }

  const cleanPath = pathname.replace(/\/+$/, "");
  const querySuffix = keptQueryPairs.length > 0 ? `?${keptQueryPairs.join("&")}` : "";
  return `${host}${cleanPath}${querySuffix}`;
}

export function detectPlatformIdFromUrl(
  rawUrl: string,
  platforms: PlatformConfig[]
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  let bareHost = parsed.hostname.toLowerCase();
  if (bareHost.startsWith("www.")) {
    bareHost = bareHost.slice(4);
  }
  if (!bareHost) return null;

  return findMatchingPlatform(bareHost, platforms)?.id ?? null;
}

function findMatchingPlatform(
  bareHost: string,
  platforms: PlatformConfig[]
): PlatformConfig | undefined {
  return platforms.find((platform) =>
    platform.hosts.some((candidate) => {
      const cleanCandidate = candidate.toLowerCase().replace(/^www\./, "");
      return (
        bareHost === cleanCandidate ||
        bareHost.endsWith(`.${cleanCandidate}`)
      );
    })
  );
}

/**
 * Derive a privacy-enhanced embed URL using a platform's declarative embed_template
 * from data/config.yaml (e.g. YouTube {id} from ?v= or youtu.be/<id>).
 */
export function resolvePlatformEmbedUrl(
  rawUrl: string,
  platformId: string,
  platforms: PlatformConfig[]
): string | null {
  const platform = platforms.find((p) => p.id === platformId);
  if (!platform?.embed_template) return null;

  const contentId = resolvePlatformContentId(rawUrl, platform);
  return contentId
    ? platform.embed_template.replace("{id}", encodeURIComponent(contentId))
    : null;
}

/**
 * Derive a platform-provided preview image only when the platform explicitly
 * declares a stable thumbnail template. This never fetches or scrapes a page.
 */
export function resolvePlatformThumbnailUrl(
  rawUrl: string,
  platformId: string,
  platforms: PlatformConfig[]
): string | null {
  const platform = platforms.find((p) => p.id === platformId);
  if (!platform?.thumbnail_template) return null;

  const contentId = resolvePlatformContentId(rawUrl, platform);
  return contentId
    ? platform.thumbnail_template.replace("{id}", encodeURIComponent(contentId))
    : null;
}

function resolvePlatformContentId(
  rawUrl: string,
  platform: PlatformConfig
): string | null {
  if (detectPlatformIdFromUrl(rawUrl, [platform]) !== platform.id) {
    return null;
  }
  const canonical = normalizeUrl(rawUrl, [platform]);
  if (!canonical) return null;

  try {
    const parsed = new URL(`https://${canonical}`);
    const paramName =
      platform.canonical_rules.short_target_param ||
      platform.canonical_rules.keep_query_params[0];
    const idFromQuery = paramName ? parsed.searchParams.get(paramName) : null;
    const idFromPath = parsed.pathname.split("/").filter(Boolean).pop() ?? null;
    return idFromQuery || idFromPath;
  } catch {
    return null;
  }
}
