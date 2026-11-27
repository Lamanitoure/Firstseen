import React, { useMemo } from "react";
import { Globe } from "lucide-react";
import { formatLanguageLabel } from "../../core/iso";
import { t } from "../i18n";

interface LanguageSelectorProps {
  lang: string;
  defaultLocale: string;
  locales: string[];
  strings: Record<string, string>;
  onChangeLocale: (nextLocale: string) => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  lang,
  defaultLocale,
  locales,
  strings,
  onChangeLocale,
}) => {
  const orderedLocales = useMemo(() => {
    const rest = locales.filter((code) => code !== defaultLocale);
    return locales.includes(defaultLocale) ? [defaultLocale, ...rest] : locales;
  }, [defaultLocale, locales]);

  if (orderedLocales.length <= 1) return null;

  return (
    <label className="relative inline-flex shrink-0 items-center border border-hairline bg-surface text-xs text-ink transition-colors focus-within:border-lapis hover:border-ink-muted">
      <Globe
        className="pointer-events-none ms-2 h-3.5 w-3.5 shrink-0 text-ink-muted"
        aria-hidden="true"
      />
      <select
        aria-label={t(strings, "lang.switch_label")}
        value={lang}
        onChange={(e) => onChangeLocale(e.target.value)}
        className="cursor-pointer appearance-none bg-transparent py-1 pe-5 ps-1 text-[11px] font-medium text-ink focus:outline-none sm:py-1.5 sm:pe-6 sm:ps-1.5 sm:text-xs"
      >
        {orderedLocales.map((code) => (
          <option key={code} value={code}>
            {formatLanguageLabel(code, code)}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute end-1.5 text-[10px] text-ink-muted sm:end-2"
      >
        ▾
      </span>
    </label>
  );
};
