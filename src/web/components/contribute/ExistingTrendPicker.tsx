import React, { useState } from "react";
import { t } from "../../i18n";
import { filterExistingTrendOptions } from "./draftWorkflow";

export interface ExistingTrendOption {
  id: string;
  title: string;
}

interface ExistingTrendPickerProps {
  options: ExistingTrendOption[];
  value: string;
  strings: Record<string, string>;
  onChange: (trendId: string) => void;
  className?: string;
  fieldClassName?: string;
  controlClassName?: string;
  actionSlot?: React.ReactNode;
}

/** Lets contributors find a record before they choose it. */
export const ExistingTrendPicker: React.FC<ExistingTrendPickerProps> = ({
  options,
  value,
  strings,
  onChange,
  className,
  fieldClassName = "min-w-[220px] flex-1",
  controlClassName = "px-2.5 py-1.5 text-xs",
  actionSlot,
}) => {
  const [search, setSearch] = useState("");
  const matchingOptions = filterExistingTrendOptions(options, search);

  return (
    <div className={className}>
      <label className={`${fieldClassName} text-xs font-medium text-ink`}>
        {t(strings, "contribute.search_existing_trend")}
        <input
          type="search"
          value={search}
          onChange={(event) => {
            const nextSearch = event.target.value;
            setSearch(nextSearch);
            if (value) {
              const stillMatches = filterExistingTrendOptions(options, nextSearch).some(
                (option) => option.id === value
              );
              if (!stillMatches) {
                onChange("");
              }
            }
          }}
          placeholder={t(strings, "contribute.search_existing_placeholder")}
          className={`fs-control mt-1.5 w-full bg-surface text-ink ${controlClassName}`}
        />
      </label>

      <label className={`${fieldClassName} text-xs font-medium text-ink`}>
        {t(strings, "contribute.select_existing_trend")}
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={!matchingOptions.length}
          className={`fs-control mt-1.5 w-full bg-surface text-ink disabled:cursor-not-allowed disabled:opacity-45 ${controlClassName}`}
        >
          <option value="" disabled>
            {t(strings, "contribute.select_existing_placeholder")}
          </option>
          {matchingOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title}
            </option>
          ))}
        </select>
      </label>

      {actionSlot}

      {!matchingOptions.length && (
        <p className="col-span-full w-full text-xs text-ink-muted" role="status">
          {t(strings, "contribute.no_matching_existing_trends")}
        </p>
      )}
    </div>
  );
};
