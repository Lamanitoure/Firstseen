import React from "react";
import { RotateCcw } from "lucide-react";
import { getCountryName } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import { getPlatformDisplayName } from "../../utils/platformMeta";

interface ArchiveFilterBarProps {
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  availablePlatforms: string[];
  availableCountries: string[];
  kindFilter: string;
  platformFilter: string;
  countryFilter: string;
  certaintyFilter: string;
  conflictsOnly: boolean;
  hasActiveFilters: boolean;
  onChangeKind: (next: string) => void;
  onChangePlatform: (next: string) => void;
  onChangeCountry: (next: string) => void;
  onChangeCertainty: (next: string) => void;
  onToggleConflicts: () => void;
  onResetFilters: () => void;
}

export const ArchiveFilterBar: React.FC<ArchiveFilterBarProps> = ({
  lang,
  config,
  strings,
  availablePlatforms,
  availableCountries,
  kindFilter,
  platformFilter,
  countryFilter,
  certaintyFilter,
  conflictsOnly,
  hasActiveFilters,
  onChangeKind,
  onChangePlatform,
  onChangeCountry,
  onChangeCertainty,
  onToggleConflicts,
  onResetFilters,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2.5 text-xs">
      {/* Kind Segmented Filter */}
      <div className="flex flex-wrap items-center gap-1 border border-hairline bg-stone-warm p-1">
        <button
          type="button"
          onClick={() => onChangeKind("all")}
          aria-pressed={kindFilter === "all"}
          className={`cursor-pointer whitespace-nowrap px-2.5 py-1 transition-colors ${
            kindFilter === "all"
              ? "bg-ink font-semibold text-paper"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          {t(strings, "home.filter_all")}
        </button>
        {config.taxonomy.kinds.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => onChangeKind(k.id)}
            aria-pressed={kindFilter === k.id}
            className={`cursor-pointer whitespace-nowrap px-2.5 py-1 transition-colors ${
              kindFilter === k.id
                ? "bg-ink font-semibold text-paper"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {t(strings, `kind.${k.id}`, k.id)}
          </button>
        ))}
      </div>

      {/* Platform Select */}
      {availablePlatforms.length > 0 && (
        <label className="flex items-center gap-2 border border-hairline bg-surface px-2.5 py-1.5 text-ink-muted">
          <span className="whitespace-nowrap">{t(strings, "home.filter_platform")}:</span>
          <select
            value={platformFilter}
            onChange={(e) => onChangePlatform(e.target.value)}
            className="cursor-pointer bg-transparent font-medium text-ink focus:outline-none"
          >
            <option value="all">{t(strings, "home.filter_all")}</option>
            {availablePlatforms.map((platformId) => (
              <option key={platformId} value={platformId}>
                {getPlatformDisplayName(platformId, config.platforms, strings)}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* Country Select */}
      {availableCountries.length > 0 && (
        <label className="flex items-center gap-2 border border-hairline bg-surface px-2.5 py-1.5 text-ink-muted">
          <span className="whitespace-nowrap">{t(strings, "home.filter_country")}:</span>
          <select
            value={countryFilter}
            onChange={(e) => onChangeCountry(e.target.value)}
            className="cursor-pointer bg-transparent font-medium text-ink focus:outline-none"
          >
            <option value="all">{t(strings, "home.filter_all")}</option>
            {availableCountries.map((code) => (
              <option key={code} value={code}>
                {getCountryName(code, lang)} ({code})
              </option>
            ))}
          </select>
        </label>
      )}

      {/* Certainty Select */}
      <label className="flex items-center gap-2 border border-hairline bg-surface px-2.5 py-1.5 text-ink-muted">
        <span className="whitespace-nowrap">{t(strings, "home.filter_certainty")}:</span>
        <select
          value={certaintyFilter}
          onChange={(e) => onChangeCertainty(e.target.value)}
          className="cursor-pointer bg-transparent font-medium text-ink focus:outline-none"
        >
          <option value="all">{t(strings, "home.filter_all")}</option>
          {config.taxonomy.certainty_levels.map((c) => (
            <option key={c.id} value={c.id}>
              {t(strings, `certainty.${c.id}`, c.id)}
            </option>
          ))}
        </select>
      </label>

      {/* Conflict Toggle */}
      <button
        type="button"
        onClick={onToggleConflicts}
        aria-pressed={conflictsOnly}
        className={`cursor-pointer whitespace-nowrap border px-3 py-1.5 font-medium transition-colors ${
          conflictsOnly
            ? "border-ochre bg-ochre text-white"
            : "border-hairline bg-surface text-ink-muted hover:text-ink"
        }`}
      >
        {t(strings, "home.filter_conflicts_only")}
      </button>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap px-2 py-1.5 text-ink-muted transition-colors hover:text-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(strings, "home.filter_reset")}</span>
        </button>
      )}
    </div>
  );
};
