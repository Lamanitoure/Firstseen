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

let cachedIsoCodes: Set<string> | null = null;

export function getValidIsoCountries(): Set<string> {
  if (cachedIsoCodes) return cachedIsoCodes;
  const display = new Intl.DisplayNames(["en"], { type: "region" });
  const codes = new Set<string>();
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let i = 0; i < letters.length; i += 1) {
    for (let j = 0; j < letters.length; j += 1) {
      const code = `${letters[i]}${letters[j]}`;
      // Skip private/user-assigned ISO ranges (AA, QM-QZ, XA-XZ, ZZ)
      if (
        code === "AA" ||
        code === "ZZ" ||
        (code >= "QM" && code <= "QZ") ||
        (code >= "XA" && code <= "XZ")
      ) {
        continue;
      }
      const name = display.of(code);
      if (name && name !== code && !name.includes("Unknown Region")) {
        codes.add(code);
      }
    }
  }
  cachedIsoCodes = codes;
  return codes;
}

export function isValidIsoCountry(code: string): boolean {
  return /^[A-Z]{2}$/.test(code) && getValidIsoCountries().has(code);
}

export function getCountryName(code: string | null | undefined, lang: string): string {
  if (!code) return "";
  try {
    const display = new Intl.DisplayNames([lang], { type: "region" });
    return display.of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
}

export function pickLocalizedText(
  mapping: Record<string, string> | null | undefined,
  lang: string,
  defaultLocale: string
): string {
  if (!mapping) return "";
  return mapping[lang] || mapping[defaultLocale] || Object.values(mapping)[0] || "";
}
