import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  discoverLocales,
  getCountryName,
  getLanguageName,
  getLocalizedCountryOptions,
  isValidIsoCountry,
  loadConfig,
  LOCALES_DIR,
} from "../src/core/config";

const config = loadConfig();

test("all auto-discovered locales have identical non-empty keys matching default_locale", () => {
  const locales = discoverLocales();
  assert.ok(locales.includes(config.default_locale));
  assert.ok(locales.length >= 2);

  const readKeys = (lang: string) =>
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${lang}.json`), "utf-8")) as Record<
      string,
      string
    >;

  const base = readKeys(config.default_locale);
  const baseKeys = Object.keys(base).sort();

  for (const lang of locales) {
    const data = readKeys(lang);
    assert.deepEqual(Object.keys(data).sort(), baseKeys, `Key mismatch in ${lang}.json`);
    for (const key of baseKeys) {
      assert.ok(
        typeof data[key] === "string" && data[key].trim().length > 0,
        `Empty translation for "${key}" in ${lang}.json`
      );
    }
  }
});

test("ISO 3166-1 and Intl.DisplayNames resolution require zero hardcoded lists", () => {
  assert.equal(isValidIsoCountry("CI"), true);
  assert.equal(isValidIsoCountry("FR"), true);
  assert.equal(isValidIsoCountry("JP"), true);
  assert.equal(isValidIsoCountry("NG"), true);
  assert.equal(isValidIsoCountry("XX"), false);
  assert.equal(isValidIsoCountry("ZZ"), false);
  assert.ok(getCountryName("CI", "en").length > 0);
  assert.ok(getCountryName("CI", "fr").length > 0);
  assert.ok(getLanguageName("fr", "en").toLowerCase().includes("french"));
  assert.ok(getLanguageName("en", "fr").toLowerCase().includes("anglais"));
  assert.ok(getLanguageName("ja", "en").toLowerCase().includes("japanese"));

  const frCountries = getLocalizedCountryOptions("fr");
  assert.ok(frCountries.length > 200);
  const france = frCountries.find((c) => c.code === "FR");
  assert.equal(france?.name, "France");
  assert.ok(!frCountries.some((c) => c.code === "XX" || c.code === "ZZ"));
});
