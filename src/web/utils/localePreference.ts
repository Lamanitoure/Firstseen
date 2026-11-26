import { negotiateLocale } from "../../core/iso";
import type { RouteState } from "../types";

export const LOCALE_STORAGE_KEY = "firstseen.locale";
export const AUTO_LOCALE_OPTION = "auto";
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

export function getDevicePreferredLocales(): string[] {
  if (typeof navigator === "undefined") return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return [...navigator.languages];
  }
  return navigator.language ? [navigator.language] : [];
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
    if (!locale || locale === AUTO_LOCALE_OPTION || !availableLocales.includes(locale)) {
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
  deviceLocales: readonly string[];
  availableLocales: readonly string[];
  defaultLocale: string;
}): string {
  const {
    explicitPathLocale,
    storedLocale,
    deviceLocales,
    availableLocales,
    defaultLocale,
  } = options;

  if (explicitPathLocale && availableLocales.includes(explicitPathLocale)) {
    return explicitPathLocale;
  }
  if (storedLocale && availableLocales.includes(storedLocale)) {
    return storedLocale;
  }
  return negotiateLocale(deviceLocales, availableLocales, defaultLocale);
}

export function parsePathname(
  pathname: string,
  locales: readonly string[],
  defaultLocale: string,
  options?: {
    storedLocale?: string | null;
    deviceLocales?: readonly string[];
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
    deviceLocales: options?.deviceLocales ?? getDevicePreferredLocales(),
    availableLocales: locales,
    defaultLocale,
  });

  const hasExplicitLocale = explicitPathLocale !== null;
  const section = parts[offset];
  const slug = parts[offset + 1];

  if (section === "trend" && slug) {
    return {
      route: { view: "trend", lang, trendId: decodeURIComponent(slug) },
      hasExplicitLocale,
    };
  }
  if (section === "graph") {
    return { route: { view: "graph", lang }, hasExplicitLocale };
  }
  if (section === "contribute") {
    return { route: { view: "contribute", lang }, hasExplicitLocale };
  }
  return { route: { view: "home", lang }, hasExplicitLocale };
}

export function buildRoutePath(route: RouteState): string {
  if (route.view === "trend") {
    return `/${route.lang}/trend/${encodeURIComponent(route.trendId)}/`;
  }
  if (route.view === "graph") {
    return `/${route.lang}/graph/`;
  }
  if (route.view === "contribute") {
    return `/${route.lang}/contribute/`;
  }
  return `/${route.lang}/`;
}
