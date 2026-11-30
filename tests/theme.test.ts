import assert from "node:assert/strict";
import test from "node:test";
import type { StorageLike } from "../src/web/utils/localePreference";
import {
  applyThemeToDocument,
  DEFAULT_THEME,
  isThemeMode,
  readStoredTheme,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
  toggleThemeMode,
  writeStoredTheme,
} from "../src/web/utils/themePreference";

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test("themePreference validates, reads, writes, and clears stored theme", () => {
  assert.equal(isThemeMode("light"), true);
  assert.equal(isThemeMode("dark"), true);
  assert.equal(isThemeMode("sepia"), false);
  assert.equal(isThemeMode(null), false);

  const storage = createMemoryStorage();
  assert.equal(readStoredTheme(storage), null);

  writeStoredTheme("dark", storage);
  assert.equal(storage.getItem(THEME_STORAGE_KEY), "dark");
  assert.equal(readStoredTheme(storage), "dark");

  writeStoredTheme("light", storage);
  assert.equal(readStoredTheme(storage), "light");

  writeStoredTheme(null, storage);
  assert.equal(readStoredTheme(storage), null);

  const corruptStorage = createMemoryStorage({ [THEME_STORAGE_KEY]: "invalid" });
  assert.equal(readStoredTheme(corruptStorage), null);
});

test("resolveInitialTheme prioritizes stored preference, then system preference, then light default", () => {
  assert.equal(resolveInitialTheme({ storedTheme: "light", prefersDark: true }), "light");
  assert.equal(resolveInitialTheme({ storedTheme: "dark", prefersDark: false }), "dark");
  assert.equal(resolveInitialTheme({ storedTheme: null, prefersDark: true }), "dark");
  assert.equal(resolveInitialTheme({ storedTheme: null, prefersDark: false }), "light");
  assert.equal(resolveInitialTheme(), DEFAULT_THEME);
});

test("toggleThemeMode and applyThemeToDocument flip class and dataset cleanly", () => {
  assert.equal(toggleThemeMode("light"), "dark");
  assert.equal(toggleThemeMode("dark"), "light");

  const classes = new Set<string>();
  const target = {
    classList: {
      toggle(token: string, force?: boolean) {
        if (force === undefined) {
          if (classes.has(token)) classes.delete(token);
          else classes.add(token);
        } else if (force) {
          classes.add(token);
        } else {
          classes.delete(token);
        }
      },
    },
    dataset: {} as Record<string, string | undefined>,
  };

  applyThemeToDocument("dark", target);
  assert.equal(classes.has("dark"), true);
  assert.equal(target.dataset.theme, "dark");

  applyThemeToDocument("light", target);
  assert.equal(classes.has("dark"), false);
  assert.equal(target.dataset.theme, "light");
});
