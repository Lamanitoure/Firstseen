import type { ContributeLane, ContributionMode } from "../../submissions/types";
import type { RouteState } from "../types";

export const LOCALE_STORAGE_KEY = "firstseen.locale";
export const FALLBACK_DEFAULT_LOCALE = "en";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getSafeStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredLocale(
  availableLocales: readonly string[],
  storage?: StorageLike | null
): string | null {
  const target = getSafeStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(LOCALE_STORAGE_KEY);
    if (!raw) return null;
    return availableLocales.includes(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredLocale(
  locale: string | null,
  availableLocales: readonly string[],
  storage?: StorageLike | null
): void {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    if (!locale || !availableLocales.includes(locale)) {
      target.removeItem(LOCALE_STORAGE_KEY);
      return;
    }
    target.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function resolveEffectiveLocale(options: {
  explicitPathLocale?: string | null;
  storedLocale?: string | null;
  availableLocales: readonly string[];
  defaultLocale: string;
}): string {
  const { explicitPathLocale, storedLocale, availableLocales, defaultLocale } = options;

  if (explicitPathLocale && availableLocales.includes(explicitPathLocale)) {
    return explicitPathLocale;
  }
  if (storedLocale && availableLocales.includes(storedLocale)) {
    return storedLocale;
  }
  return availableLocales.includes(defaultLocale)
    ? defaultLocale
    : (availableLocales[0] ?? defaultLocale);
}

function parseContributeQuery(search?: string): {
  lane?: ContributeLane;
  mode?: ContributionMode;
  trendId?: string;
  prefillUrl?: string;
  signalId?: string;
} {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== "undefined"
        ? window.location.search
        : "";
  if (!rawSearch) return {};
  const params = new URLSearchParams(rawSearch);
  const rawLane = params.get("lane");
  const lane: ContributeLane | undefined =
    rawLane === "express" || rawLane === "dossier" ? rawLane : undefined;
  const rawMode = params.get("mode");
  const mode: ContributionMode | undefined =
    rawMode === "correction" || rawMode === "earlier_trace" || rawMode === "new"
      ? rawMode
      : undefined;
  const trendId = params.get("trend")?.trim() || undefined;
  const prefillUrl = params.get("url")?.trim() || undefined;
  const signalId = params.get("signal")?.trim() || undefined;
  return { lane, mode, trendId, prefillUrl, signalId };
}

/**
 * New status links keep the capability in the URL fragment, which browsers do
 * not send to servers. Query-string support keeps existing links working.
 */
function readTrackingAccessToken(options?: { search?: string; hash?: string }): string | undefined {
  const rawHash =
    options?.hash !== undefined
      ? options.hash
      : typeof window !== "undefined"
        ? window.location.hash
        : "";
  const fragment = rawHash.startsWith("#") ? rawHash.slice(1) : rawHash;
  const fromFragment = new URLSearchParams(fragment).get("access")?.trim();
  if (fromFragment) return fromFragment;
  return new URLSearchParams(options?.search ?? "").get("access")?.trim() || undefined;
}

export function parsePathname(
  pathname: string,
  locales: readonly string[],
  defaultLocale: string,
  options?: {
    storedLocale?: string | null;
    search?: string;
    hash?: string;
  }
): { route: RouteState; hasExplicitLocale: boolean } {
  const parts = pathname.split("/").filter(Boolean);
  let explicitPathLocale: string | null = null;
  let offset = 0;

  if (parts[0] && locales.includes(parts[0])) {
    explicitPathLocale = parts[0];
    offset = 1;
  }

  const lang = resolveEffectiveLocale({
    explicitPathLocale,
    storedLocale: options?.storedLocale ?? readStoredLocale(locales),
    availableLocales: locales,
    defaultLocale,
  });

  const hasExplicitLocale = explicitPathLocale !== null;
  const section = parts[offset];
  const slug = parts[offset + 1];

  if (section === "trend" && slug && parts[offset + 2] === "analysis") {
    return {
      route: { view: "trend-analysis", lang, trendId: decodeURIComponent(slug) },
      hasExplicitLocale,
    };
  }
  if (section === "trend" && slug) {
    return {
      route: { view: "trend", lang, trendId: decodeURIComponent(slug) },
      hasExplicitLocale,
    };
  }
  if (section === "graph") {
    return { route: { view: "graph", lang }, hasExplicitLocale };
  }
  if (section === "signal" && slug) {
    const accessToken = readTrackingAccessToken(options);
    return {
      route: {
        view: "signal-status",
        lang,
        trackingId: decodeURIComponent(slug),
        ...(accessToken ? { accessToken } : {}),
      },
      hasExplicitLocale,
    };
  }
  if (section === "submission" && slug) {
    const accessToken = readTrackingAccessToken(options);
    return {
      route: {
        view: "submission-status",
        lang,
        trackingId: decodeURIComponent(slug),
        ...(accessToken ? { accessToken } : {}),
      },
      hasExplicitLocale,
    };
  }
  if (section === "moderation") {
    return { route: { view: "moderation", lang }, hasExplicitLocale };
  }
  if (section === "contribute") {
    const query = parseContributeQuery(options?.search);
    return {
      route: {
        view: "contribute",
        lang,
        ...(query.lane ? { lane: query.lane } : {}),
        ...(query.mode ? { mode: query.mode } : {}),
        ...(query.trendId ? { trendId: query.trendId } : {}),
        ...(query.prefillUrl ? { prefillUrl: query.prefillUrl } : {}),
        ...(query.signalId ? { signalId: query.signalId } : {}),
      },
      hasExplicitLocale,
    };
  }
  return { route: { view: "home", lang }, hasExplicitLocale };
}

export function buildRoutePath(route: RouteState): string {
  if (route.view === "trend") {
    return `/${route.lang}/trend/${encodeURIComponent(route.trendId)}/`;
  }
  if (route.view === "trend-analysis") {
    return `/${route.lang}/trend/${encodeURIComponent(route.trendId)}/analysis/`;
  }
  if (route.view === "graph") {
    return `/${route.lang}/graph/`;
  }
  if (route.view === "signal-status") {
    const access = route.accessToken
      ? `#access=${encodeURIComponent(route.accessToken)}`
      : "";
    return `/${route.lang}/signal/${encodeURIComponent(route.trackingId)}/${access}`;
  }
  if (route.view === "submission-status") {
    const access = route.accessToken
      ? `#access=${encodeURIComponent(route.accessToken)}`
      : "";
    return `/${route.lang}/submission/${encodeURIComponent(route.trackingId)}/${access}`;
  }
  if (route.view === "moderation") {
    return `/${route.lang}/moderation/`;
  }
  if (route.view === "contribute") {
    const params = new URLSearchParams();
    if (route.lane) params.set("lane", route.lane);
    if (route.mode && route.mode !== "new") params.set("mode", route.mode);
    if (route.trendId) params.set("trend", route.trendId);
    if (route.prefillUrl) params.set("url", route.prefillUrl);
    if (route.signalId) params.set("signal", route.signalId);
    const qs = params.toString();
    return qs ? `/${route.lang}/contribute/?${qs}` : `/${route.lang}/contribute/`;
  }
  return `/${route.lang}/`;
}
