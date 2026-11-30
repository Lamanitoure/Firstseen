import type { StorageLike } from "./localePreference";

export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "firstseen.theme";
export const DEFAULT_THEME: ThemeMode = "light";

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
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

export function readStoredTheme(storage?: StorageLike | null): ThemeMode | null {
  const target = getSafeStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(THEME_STORAGE_KEY);
    return isThemeMode(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredTheme(
  theme: ThemeMode | null,
  storage?: StorageLike | null
): void {
  const target = getSafeStorage(storage);
  if (!target) return;
  try {
    if (!theme) {
      target.removeItem(THEME_STORAGE_KEY);
      return;
    }
    target.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function detectSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

export function resolveInitialTheme(options?: {
  storedTheme?: ThemeMode | null;
  prefersDark?: boolean;
}): ThemeMode {
  if (isThemeMode(options?.storedTheme)) {
    return options.storedTheme;
  }
  if (options?.prefersDark) {
    return "dark";
  }
  return DEFAULT_THEME;
}

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === "dark" ? "light" : "dark";
}

export interface ThemeTargetElement {
  classList: {
    toggle(token: string, force?: boolean): unknown;
  };
  dataset: Record<string, string | undefined>;
}

export function applyThemeToDocument(
  theme: ThemeMode,
  root?: ThemeTargetElement | null
): void {
  const target =
    root ??
    (typeof document !== "undefined" ? document.documentElement : null);
  if (!target) return;
  target.classList.toggle("dark", theme === "dark");
  target.dataset.theme = theme;
}
