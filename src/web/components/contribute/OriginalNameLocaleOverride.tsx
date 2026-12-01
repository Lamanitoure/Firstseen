import React from "react";
import { getLanguageName } from "../../../core/iso";
import { t } from "../../i18n";

interface OriginalNameLocaleOverrideProps {
  lang: string;
  nameOriginLocale: string;
  supportedContributionLocales: string[];
  strings: Record<string, string>;
  onChange: (locale: string) => void;
}

export const OriginalNameLocaleOverride: React.FC<OriginalNameLocaleOverrideProps> = ({
  lang,
  nameOriginLocale,
  supportedContributionLocales,
  strings,
  onChange,
}) => (
  <details className="border-s-2 border-hairline ps-3 text-xs">
    <summary className="cursor-pointer font-medium text-ink-muted hover:text-ink">
      {t(strings, "contribute.original_name_language_toggle")}
    </summary>
    <div className="mt-3 max-w-sm space-y-2">
      <p className="leading-relaxed text-ink-muted">
        {t(strings, "contribute.original_name_language_help")}
      </p>
      <label className="block font-medium text-ink">
        {t(strings, "contribute.original_name_language_label")}
        <select
          value={nameOriginLocale}
          onChange={(event) => onChange(event.target.value)}
          className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
        >
          {supportedContributionLocales.map((code) => (
            <option key={code} value={code}>
              {getLanguageName(code, lang)}
            </option>
          ))}
        </select>
      </label>
    </div>
  </details>
);
