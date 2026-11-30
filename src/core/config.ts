import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load as loadYaml } from "js-yaml";
import { AppConfigSchema, type AppConfig } from "../schema/config.schema";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT = path.resolve(__dirname, "../..");
export const DATA_DIR = path.join(ROOT, "data");
export const LOCALES_DIR = path.join(ROOT, "locales");

export function loadConfig(): AppConfig {
  const raw = fs.readFileSync(path.join(DATA_DIR, "config.yaml"), "utf-8");
  const parsed = loadYaml(raw);
  return AppConfigSchema.parse(parsed);
}

export function discoverLocales(): string[] {
  if (!fs.existsSync(LOCALES_DIR)) {
    return [];
  }
  return fs
    .readdirSync(LOCALES_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.replace(/\.json$/, ""))
    .sort();
}

export function loadLocale(lang: string, defaultLocale: string): Record<string, string> {
  const readJson = (code: string): Record<string, string> => {
    const filePath = path.join(LOCALES_DIR, `${code}.json`);
    if (!fs.existsSync(filePath)) return {};
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as Record<string, string>;
  };

  const base = readJson(defaultLocale);
  if (lang === defaultLocale) {
    return base;
  }
  return { ...base, ...readJson(lang) };
}

export {
  getValidIsoCountries,
  isValidIsoCountry,
  getCountryName,
  getLocalizedCountryOptions,
  getLanguageName,
  formatLanguageLabel,
  getLocaleDirection,
  negotiateLocale,
  pickLocalizedText,
  pickOriginalText,
} from "./iso";
