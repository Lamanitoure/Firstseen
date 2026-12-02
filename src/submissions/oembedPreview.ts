import dns from "node:dns/promises";
import net from "node:net";
import {
  detectPlatformIdFromUrl,
  normalizeUrl,
  resolvePlatformThumbnailUrl,
} from "../core/normalize";
import type { PlatformConfig } from "../schema/config.schema";
import type { MediaPreviewSuggestion } from "./types";
import { isBlockedIpAddress, validateCheckableUrl } from "./urlProber";

const DEFAULT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const DEFAULT_CACHE_MAX_ENTRIES = 200;
const DEFAULT_TIMEOUT_MS = 3500;
const MAX_PREVIEW_JSON_BYTES = 64 * 1024;

export type ResolvedPreviewProvider =
  | {
      kind: "template";
      platformId: string;
      thumbnailUrl: string;
    }
  | {
      kind: "oembed" | "api";
      platformId: string;
      providerName: string;
      endpoint: string;
    }
  | {
      kind: "manual_only";
      platformId: string | null;
    };

export interface MediaPreviewCacheEntry {
  value: MediaPreviewSuggestion;
  expiresAt: number;
}

export class BoundedPreviewCache {
  private readonly entries = new Map<string, MediaPreviewCacheEntry>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;

  constructor(options?: { maxEntries?: number; ttlMs?: number }) {
    this.maxEntries = options?.maxEntries ?? DEFAULT_CACHE_MAX_ENTRIES;
    this.ttlMs = options?.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  }

  get(key: string, now = Date.now()): MediaPreviewSuggestion | null {
    const existing = this.entries.get(key);
    if (!existing) return null;
    if (existing.expiresAt <= now) {
      this.entries.delete(key);
      return null;
    }
    // Refresh insertion order for LRU eviction.
    this.entries.delete(key);
    this.entries.set(key, existing);
    return existing.value;
  }

  set(key: string, value: MediaPreviewSuggestion, now = Date.now()): void {
    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      }
    }
    this.entries.set(key, {
      value,
      expiresAt: now + this.ttlMs,
    });
  }
}

const defaultPreviewCache = new BoundedPreviewCache();

function buildBlueskyThreadUri(parsed: URL): string | null {
  const segments = parsed.pathname.split("/").filter(Boolean);
  if (
    segments.length >= 4 &&
    segments[0] === "profile" &&
    segments[2] === "post" &&
    segments[1] &&
    segments[3]
  ) {
    return `at://${segments[1]}/app.bsky.feed.post/${segments[3]}`;
  }
  return null;
}

export function resolvePreviewProvider(
  rawUrl: string,
  platforms: PlatformConfig[]
): ResolvedPreviewProvider | null {
  const parsed = validateCheckableUrl(rawUrl);
  if (!parsed) return null;

  const platformId = detectPlatformIdFromUrl(parsed.toString(), platforms);
  if (!platformId) {
    return { kind: "manual_only", platformId: null };
  }

  const templateThumb = resolvePlatformThumbnailUrl(
    parsed.toString(),
    platformId,
    platforms
  );
  if (templateThumb) {
    return {
      kind: "template",
      platformId,
      thumbnailUrl: templateThumb,
    };
  }

  const target = parsed.toString();
  switch (platformId) {
    case "tiktok":
      return {
        kind: "oembed",
        platformId,
        providerName: "TikTok",
        endpoint: `https://www.tiktok.com/oembed?url=${encodeURIComponent(target)}`,
      };
    case "vimeo":
      return {
        kind: "oembed",
        platformId,
        providerName: "Vimeo",
        endpoint: `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(target)}`,
      };
    case "soundcloud":
      return {
        kind: "oembed",
        platformId,
        providerName: "SoundCloud",
        endpoint: `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(target)}`,
      };
    case "spotify":
      return {
        kind: "oembed",
        platformId,
        providerName: "Spotify",
        endpoint: `https://open.spotify.com/oembed?url=${encodeURIComponent(target)}`,
      };
    case "bluesky": {
      const atUri = buildBlueskyThreadUri(parsed);
      if (!atUri) {
        return { kind: "manual_only", platformId };
      }
      return {
        kind: "api",
        platformId,
        providerName: "Bluesky",
        endpoint: `https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(atUri)}&depth=0&parentHeight=0`,
      };
    }
    default:
      return { kind: "manual_only", platformId };
  }
}

export function sanitizeHttpsPreviewUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const checked = validateCheckableUrl(trimmed);
  if (!checked || checked.protocol !== "https:") {
    return null;
  }
  return checked.toString();
}

function asNonEmptyString(raw: unknown, maxLength = 160): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLength);
}

function extractBlueskyEmbedThumbnail(embed: unknown): string | null {
  if (!embed || typeof embed !== "object") return null;
  const obj = embed as Record<string, unknown>;

  if (Array.isArray(obj.images) && obj.images.length > 0) {
    const first = obj.images[0] as Record<string, unknown> | undefined;
    const thumb = sanitizeHttpsPreviewUrl(first?.thumb ?? first?.fullsize);
    if (thumb) return thumb;
  }

  if (obj.external && typeof obj.external === "object") {
    const external = obj.external as Record<string, unknown>;
    const thumb = sanitizeHttpsPreviewUrl(external.thumb);
    if (thumb) return thumb;
  }

  const directThumb = sanitizeHttpsPreviewUrl(obj.thumbnail);
  if (directThumb) return directThumb;

  if (obj.media && typeof obj.media === "object") {
    return extractBlueskyEmbedThumbnail(obj.media);
  }

  return null;
}

export function parsePublicPreviewPayload(
  platformId: string,
  providerKind: "oembed" | "api",
  providerName: string,
  payload: unknown
): MediaPreviewSuggestion | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;

  if (providerKind === "oembed") {
    const thumbnailUrl = sanitizeHttpsPreviewUrl(record.thumbnail_url);
    const authorName = asNonEmptyString(record.author_name, 100);
    const title = asNonEmptyString(record.title, 160);
    if (!thumbnailUrl && !authorName && !title) {
      return null;
    }
    return {
      platformId,
      support: thumbnailUrl ? "oembed" : "manual_only",
      thumbnailUrl,
      ...(authorName ? { authorName } : {}),
      ...(title ? { title } : {}),
      providerName,
    };
  }

  const thread = record.thread as Record<string, unknown> | undefined;
  const post = thread?.post as Record<string, unknown> | undefined;
  if (!post || typeof post !== "object") return null;

  const thumbnailUrl = extractBlueskyEmbedThumbnail(post.embed);
  const author = post.author as Record<string, unknown> | undefined;
  const rawHandle = asNonEmptyString(author?.handle, 100);
  const authorName = rawHandle
    ? rawHandle.startsWith("@")
      ? rawHandle
      : `@${rawHandle}`
    : asNonEmptyString(author?.displayName, 100);
  const postRecord = post.record as Record<string, unknown> | undefined;
  const title = asNonEmptyString(postRecord?.text, 160);

  if (!thumbnailUrl && !authorName && !title) {
    return null;
  }

  return {
    platformId,
    support: thumbnailUrl ? "api" : "manual_only",
    thumbnailUrl,
    ...(authorName ? { authorName } : {}),
    ...(title ? { title } : {}),
    providerName,
  };
}

async function readBoundedJson(response: Response): Promise<unknown> {
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf-8") > MAX_PREVIEW_JSON_BYTES) {
      throw new Error("Preview payload exceeds limit");
    }
    return JSON.parse(text);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_PREVIEW_JSON_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new Error("Preview payload exceeds limit");
    }
    chunks.push(value);
  }

  const combined = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return JSON.parse(combined.toString("utf-8"));
}

export interface FetchPublicMediaPreviewOptions {
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  lookupFn?: (hostname: string) => Promise<Array<{ address: string }>>;
  cache?: BoundedPreviewCache;
  now?: () => number;
}

export async function fetchPublicMediaPreview(
  rawUrl: string,
  platforms: PlatformConfig[],
  options?: FetchPublicMediaPreviewOptions
): Promise<MediaPreviewSuggestion | null> {
  const provider = resolvePreviewProvider(rawUrl, platforms);
  if (!provider) return null;

  if (provider.kind === "template") {
    return {
      platformId: provider.platformId,
      support: "template",
      thumbnailUrl: provider.thumbnailUrl,
      providerName:
        platforms.find((p) => p.id === provider.platformId)?.name ??
        provider.platformId,
    };
  }

  if (provider.kind === "manual_only") {
    return {
      platformId: provider.platformId,
      support: "manual_only",
      thumbnailUrl: null,
    };
  }

  const cache = options?.cache ?? defaultPreviewCache;
  const now = options?.now ? options.now() : Date.now();
  const cacheKey = normalizeUrl(rawUrl, platforms) ?? rawUrl.trim();
  const cached = cache.get(cacheKey, now);
  if (cached) return cached;

  const endpointUrl = validateCheckableUrl(provider.endpoint);
  if (!endpointUrl || endpointUrl.protocol !== "https:") {
    return {
      platformId: provider.platformId,
      support: "manual_only",
      thumbnailUrl: null,
    };
  }

  const fetchImpl = options?.fetchFn ?? fetch;
  const lookupFn =
    options?.lookupFn ??
    ((hostname: string) => dns.lookup(hostname, { all: true }));

  if (!options?.fetchFn) {
    const host = endpointUrl.hostname.toLowerCase();
    if (net.isIP(host) !== 0) {
      if (isBlockedIpAddress(host)) {
        return {
          platformId: provider.platformId,
          support: "manual_only",
          thumbnailUrl: null,
        };
      }
    } else {
      try {
        const resolved = await lookupFn(host);
        if (
          resolved.length === 0 ||
          resolved.some((entry) => isBlockedIpAddress(entry.address))
        ) {
          return {
            platformId: provider.platformId,
            support: "manual_only",
            thumbnailUrl: null,
          };
        }
      } catch {
        return {
          platformId: provider.platformId,
          support: "manual_only",
          thumbnailUrl: null,
        };
      }
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );

  try {
    const response = await fetchImpl(endpointUrl.toString(), {
      method: "GET",
      redirect: "error",
      signal: controller.signal,
      headers: {
        accept: "application/json",
        "user-agent":
          "FirstSeen-MediaPreview/1.0 (+https://github.com/Lamanitoure/Firstseen)",
      },
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return {
        platformId: provider.platformId,
        support: "manual_only",
        thumbnailUrl: null,
        providerName: provider.providerName,
      };
    }

    const payload = await readBoundedJson(response);
    const parsed = parsePublicPreviewPayload(
      provider.platformId,
      provider.kind,
      provider.providerName,
      payload
    );

    const suggestion: MediaPreviewSuggestion = parsed ?? {
      platformId: provider.platformId,
      support: "manual_only",
      thumbnailUrl: null,
      providerName: provider.providerName,
    };
    cache.set(cacheKey, suggestion, options?.now ? options.now() : Date.now());
    return suggestion;
  } catch {
    return {
      platformId: provider.platformId,
      support: "manual_only",
      thumbnailUrl: null,
      providerName: provider.providerName,
    };
  } finally {
    clearTimeout(timer);
  }
}
