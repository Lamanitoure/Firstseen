import React, { useState } from "react";
import { getLanguageName } from "../../../core/iso";
import { t } from "../../i18n";

interface OriginalNameLocaleOverrideProps {
  lang: string;
  contributionLocale: string;
  nameOriginLocale: string;
  supportedContributionLocales: string[];
  strings: Record<string, string>;
  onChange: (locale: string) => void;
}

export const OriginalNameLocaleOverride: React.FC<OriginalNameLocaleOverrideProps> = ({
  lang,
  contributionLocale,
  nameOriginLocale,
  supportedContributionLocales,
  strings,
  onChange,
}) => {
  const [isChoosingOverride, setIsChoosingOverride] = useState(
    nameOriginLocale !== contributionLocale
  );
  const hasOverride = nameOriginLocale !== contributionLocale;
  const showSelection = isChoosingOverride || hasOverride;

  return (
    <div className="border-s-2 border-hairline ps-3 text-xs">
      <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink-muted hover:text-ink">
        <input
          type="checkbox"
          checked={showSelection}
          onChange={(event) => {
            if (event.target.checked) {
              setIsChoosingOverride(true);
              return;
            }
            setIsChoosingOverride(false);
            onChange(contributionLocale);
          }}
        />
        <span>{t(strings, "contribute.original_name_language_toggle")}</span>
      </label>

      {showSelection && (
        <div className="mt-3 max-w-sm space-y-2">
          <p className="leading-relaxed text-ink-muted">
            {t(strings, "contribute.original_name_language_help")}
          </p>
          <label className="block font-medium text-ink">
            {t(strings, "contribute.original_name_language_label")}
            <select
              value={hasOverride ? nameOriginLocale : ""}
              onChange={(event) => {
                if (event.target.value) onChange(event.target.value);
              }}
              className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
            >
              <option value="" disabled>
                {t(strings, "contribute.original_name_language_placeholder")}
              </option>
              {supportedContributionLocales.map((code) => (
                <option key={code} value={code}>
                  {getLanguageName(code, lang)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  );
};
