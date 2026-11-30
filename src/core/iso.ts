let cachedIsoCodes: Set<string> | null = null;

export function getValidIsoCountries(): Set<string> {
  if (cachedIsoCodes) return cachedIsoCodes;
  const display = new Intl.DisplayNames(["en"], { type: "region" });
  const codes = new Set<string>();
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let i = 0; i < letters.length; i += 1) {
    for (let j = 0; j < letters.length; j += 1) {
      const code = `${letters[i]}${letters[j]}`;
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

export function getCountryName(
  code: string | null | undefined,
  lang: string
): string {
  if (!code) return "";
  try {
    const display = new Intl.DisplayNames([lang], { type: "region" });
    return display.of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
}

export function getLocalizedCountryOptions(
  lang: string
): Array<{ code: string; name: string }> {
  const options: Array<{ code: string; name: string }> = [];
  for (const code of getValidIsoCountries()) {
    options.push({
      code,
      name: getCountryName(code, lang) || code,
    });
  }
  return options.sort((a, b) => a.name.localeCompare(b.name, lang));
}

export function getLanguageName(code: string, uiLang: string): string {
  if (!code) return "";
  try {
    const display = new Intl.DisplayNames([uiLang], { type: "language" });
    return display.of(code.toLowerCase()) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export function formatLanguageLabel(code: string, uiLang?: string): string {
  const targetLocale = uiLang ?? code;
  const raw = getLanguageName(code, targetLocale);
  if (!raw) return "";
  return raw.charAt(0).toLocaleUpperCase(targetLocale) + raw.slice(1);
}

const RTL_PRIMARY_LANGS = new Set([
  "ar",
  "arc",
  "dv",
  "fa",
  "ha",
  "he",
  "iw",
  "khw",
  "ks",
  "ku",
  "ps",
  "sd",
  "ug",
  "ur",
  "yi",
]);

export function getLocaleDirection(lang: string | null | undefined): "rtl" | "ltr" {
  if (!lang) return "ltr";
  const clean = lang.trim();
  if (!clean) return "ltr";
  try {
    const loc = new Intl.Locale(clean) as Intl.Locale & {
      getTextInfo?: () => { direction?: string };
      textInfo?: { direction?: string };
    };
    const dir = loc.getTextInfo?.().direction ?? loc.textInfo?.direction;
    if (dir === "rtl" || dir === "ltr") {
      return dir;
    }
  } catch {
    // Fallback below
  }
  const primary = clean.toLowerCase().split(/[-_]/)[0];
  return RTL_PRIMARY_LANGS.has(primary) ? "rtl" : "ltr";
}

function parseAcceptLanguage(header: string): string[] {
  return header
    .split(",")
    .map((part, index) => {
      const [rawTag, ...params] = part.trim().split(";");
      let q = 1;
      for (const param of params) {
        const match = /^q\s*=\s*([0-9.]+)$/i.exec(param.trim());
        if (match) {
          const parsed = Number.parseFloat(match[1]);
          if (Number.isFinite(parsed)) q = parsed;
        }
      }
      return { tag: rawTag.trim(), q, index };
    })
    .filter((entry) => entry.tag.length > 0 && entry.tag !== "*" && entry.q > 0)
    .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.index - b.index))
    .map((entry) => entry.tag);
}

export function negotiateLocale(
  preferredLocales: readonly string[] | string | null | undefined,
  availableLocales: readonly string[],
  defaultLocale: string
): string {
  const fallback = availableLocales.includes(defaultLocale)
    ? defaultLocale
    : (availableLocales[0] ?? defaultLocale);

  if (!preferredLocales || availableLocales.length === 0) {
    return fallback;
  }

  const candidates =
    typeof preferredLocales === "string"
      ? parseAcceptLanguage(preferredLocales)
      : preferredLocales;

  const normalizedAvailable = new Map<string, string>();
  for (const loc of availableLocales) {
    normalizedAvailable.set(loc.toLowerCase(), loc);
  }

  for (const raw of candidates) {
    const clean = raw.trim().toLowerCase();
    if (!clean) continue;
    const exact = normalizedAvailable.get(clean);
    if (exact) return exact;
    const primary = clean.split(/[-_]/)[0];
    const primaryMatch = normalizedAvailable.get(primary);
    if (primaryMatch) return primaryMatch;
  }

  return fallback;
}

export function pickLocalizedText(
  mapping: Record<string, string> | null | undefined,
  lang: string,
  defaultLocale: string
): string {
  if (!mapping) return "";
  return mapping[lang] || mapping[defaultLocale] || Object.values(mapping)[0] || "";
}

/**
 * Challenge names are archival identifiers, not UI copy. The schema requires
 * this locale to point to a non-empty name, so there is deliberately no
 * language-dependent fallback here.
 */
export function pickOriginalText(
  mapping: Record<string, string>,
  originLocale: string
): string {
  return mapping[originLocale];
}
