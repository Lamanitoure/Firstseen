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

export function getLanguageName(code: string, uiLang: string): string {
  if (!code) return "";
  try {
    const display = new Intl.DisplayNames([uiLang], { type: "language" });
    return display.of(code.toLowerCase()) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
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
