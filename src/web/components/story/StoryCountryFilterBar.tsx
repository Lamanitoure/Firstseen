import React from "react";
import { getCountryName } from "../../../core/iso";
import { t } from "../../i18n";
import type { ExportedTrendPayload } from "../../types";
import type { StoryPresetKey } from "../CypherExplorer";

interface StoryCountryFilterBarProps {
  countries: string[];
  activeCountry: string | null;
  activeConfidence: ExportedTrendPayload["confidence_by_country"][string] | null;
  lang: string;
  strings: Record<string, string>;
  onSelectCountry: (code: string | null) => void;
  onSelectRule: (rule: StoryPresetKey) => void;
}

export const StoryCountryFilterBar: React.FC<StoryCountryFilterBarProps> = ({
  countries,
  activeCountry,
  activeConfidence,
  lang,
  strings,
  onSelectCountry,
  onSelectRule,
}) => {
  if (countries.length === 0) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-hairline bg-surface px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="me-1 font-medium text-ink-muted">
          {t(strings, "story.path_highlight")}:
        </span>
        <button
          type="button"
          onClick={() => onSelectCountry(null)}
          aria-pressed={activeCountry === null}
          className={`cursor-pointer whitespace-nowrap border px-2.5 py-1 transition-colors ${
            activeCountry === null
              ? "border-stage bg-stage font-semibold text-stage-ink"
              : "border-hairline bg-paper text-ink-muted hover:text-ink"
          }`}
        >
          {t(strings, "story.all_countries")}
        </button>
        {countries.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() =>
              onSelectCountry(activeCountry === code ? null : code)
            }
            aria-pressed={activeCountry === code}
            className={`cursor-pointer whitespace-nowrap border px-2.5 py-1 transition-colors ${
              activeCountry === code
                ? "border-lapis bg-lapis font-semibold text-white"
                : "border-hairline bg-paper text-ink hover:border-ink/40"
            }`}
          >
            {getCountryName(code, lang)} ({code})
          </button>
        ))}
      </div>

      {activeConfidence && (
        <div className="font-mono-tabular text-xs text-ink">
          <span className="text-ink-muted">
            {t(strings, "story.lineage_confidence")}:{" "}
          </span>
          <button
            type="button"
            onClick={() => onSelectRule("lineage_confidence")}
            className="cursor-pointer font-semibold text-lapis underline-offset-4 hover:underline"
          >
            {t(
              strings,
              `certainty.${activeConfidence.weakest_certainty}`,
              activeConfidence.weakest_certainty
            )}
          </button>
          <span> · </span>
          <span className="text-ink-muted">
            {activeConfidence.available_or_archived}/
            {activeConfidence.total_steps}{" "}
            {t(strings, "story.available_ratio")}
          </span>
        </div>
      )}
    </div>
  );
};
