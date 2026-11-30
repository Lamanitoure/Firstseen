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
    <label className="relative inline-flex h-[28px] shrink-0 items-center border border-hairline bg-surface text-xs text-ink transition-colors focus-within:border-lapis hover:border-ink-muted sm:h-auto">
      <Globe
        className="pointer-events-none ms-2 hidden h-3.5 w-3.5 shrink-0 text-ink-muted sm:block"
        aria-hidden="true"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none inline-flex items-center px-2 pe-5 text-[11px] font-medium uppercase text-ink sm:hidden"
      >
        {lang}
      </span>
      <select
        aria-label={t(strings, "lang.switch_label")}
        value={lang}
        onChange={(e) => onChangeLocale(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent text-[11px] font-medium text-ink opacity-0 focus:outline-none sm:static sm:h-auto sm:w-auto sm:py-1.5 sm:pe-6 sm:ps-1.5 sm:text-xs sm:opacity-100"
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
