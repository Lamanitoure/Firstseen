import React from "react";
import { Globe } from "lucide-react";
import { formatLanguageLabel } from "../../core/iso";
import { t, tf } from "../i18n";
import { AUTO_LOCALE_OPTION } from "../utils/localePreference";

interface LanguageSelectorProps {
  locales: string[];
  selectedPreference: string | null;
  deviceResolvedLocale: string;
  strings: Record<string, string>;
  onChangePreference: (nextLocale: string | null) => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  locales,
  selectedPreference,
  deviceResolvedLocale,
  strings,
  onChangePreference,
}) => {
  if (locales.length <= 1) return null;

  const value =
    selectedPreference && locales.includes(selectedPreference)
      ? selectedPreference
      : AUTO_LOCALE_OPTION;

  return (
    <label className="relative inline-flex shrink-0 items-center border border-hairline bg-surface text-xs text-ink transition-colors focus-within:border-lapis hover:border-ink-muted">
      <Globe
        className="pointer-events-none ml-2 h-3.5 w-3.5 shrink-0 text-ink-muted"
        aria-hidden="true"
      />
      <select
        aria-label={t(strings, "lang.switch_label")}
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          onChangePreference(next === AUTO_LOCALE_OPTION ? null : next);
        }}
        className="cursor-pointer appearance-none bg-transparent py-1 pr-5 pl-1 text-[11px] font-medium text-ink focus:outline-none sm:py-1.5 sm:pr-6 sm:pl-1.5 sm:text-xs"
      >
        <option value={AUTO_LOCALE_OPTION}>
          {tf(strings, "lang.auto_option", {
            lang: deviceResolvedLocale.toUpperCase(),
          })}
        </option>
        {locales.map((code) => (
          <option key={code} value={code}>
            {formatLanguageLabel(code, code)}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-1.5 text-[10px] text-ink-muted sm:right-2"
      >
        ▾
      </span>
    </label>
  );
};
