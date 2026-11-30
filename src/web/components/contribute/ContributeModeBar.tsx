import React from "react";
import { Clock, FilePlus2, PencilLine } from "lucide-react";
import type { ContributionMode } from "../../../submissions/types";
import { t } from "../../i18n";

export interface ExistingTrendOption {
  id: string;
  title: string;
}

interface ContributeModeBarProps {
  mode: ContributionMode;
  targetTrendId?: string;
  options: ExistingTrendOption[];
  strings: Record<string, string>;
  onSelectMode: (nextMode: ContributionMode) => void;
  onSelectTrend: (nextTrendId: string) => void;
}

export const ContributeModeBar: React.FC<ContributeModeBarProps> = ({
  mode,
  targetTrendId,
  options,
  strings,
  onSelectMode,
  onSelectTrend,
}) => {
  const hasExisting = options.length > 0;

  return (
    <div className="mt-6 flex flex-col gap-3 border border-hairline bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-1 border border-hairline bg-stone-warm p-1 text-xs">
        <button
          type="button"
          onClick={() => onSelectMode("new")}
          aria-pressed={mode === "new"}
          className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-1.5 transition-colors ${
            mode === "new"
              ? "bg-ink font-semibold text-paper"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(strings, "contribute.mode_new_short")}</span>
        </button>

        <button
          type="button"
          disabled={!hasExisting}
          onClick={() => onSelectMode("earlier_trace")}
          aria-pressed={mode === "earlier_trace"}
          className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            mode === "earlier_trace"
              ? "bg-ink font-semibold text-paper"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(strings, "contribute.mode_earlier_short")}</span>
        </button>

        <button
          type="button"
          disabled={!hasExisting}
          onClick={() => onSelectMode("correction")}
          aria-pressed={mode === "correction"}
          className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            mode === "correction"
              ? "bg-ink font-semibold text-paper"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(strings, "contribute.mode_correction_short")}</span>
        </button>
      </div>

      {mode !== "new" && hasExisting && (
        <label className="flex min-w-0 items-center gap-2 text-xs text-ink-muted sm:min-w-[260px]">
          <span className="shrink-0 font-medium text-ink">
            {t(strings, "contribute.select_existing_trend")}
          </span>
          <select
            aria-label={t(strings, "contribute.select_existing_trend")}
            value={targetTrendId ?? options[0].id}
            onChange={(e) => onSelectTrend(e.target.value)}
            className="min-w-0 flex-1 border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ink focus:border-lapis focus:outline-none"
          >
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.title}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
};
