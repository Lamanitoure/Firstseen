const localeModules = import.meta.glob("../../locales/*.json", {
  eager: true,
}) as Record<string, { default: Record<string, string> }>;

const LOCALE_MAP: Record<string, Record<string, string>> = {};

for (const [filePath, mod] of Object.entries(localeModules)) {
  const match = /\/([^/]+)\.json$/.exec(filePath);
  if (match) {
    LOCALE_MAP[match[1]] = mod.default ?? (mod as unknown as Record<string, string>);
  }
}

export function getDiscoveredLocales(): string[] {
  return Object.keys(LOCALE_MAP).sort();
}

export function getStrings(
  lang: string,
  defaultLocale: string
): Record<string, string> {
  const base = LOCALE_MAP[defaultLocale] ?? {};
  const active = LOCALE_MAP[lang] ?? {};
  return { ...base, ...active };
}

export function t(
  strings: Record<string, string>,
  key: string,
  fallback?: string
): string {
  return strings[key] || fallback || key;
}
