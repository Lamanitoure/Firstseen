import React from "react";
import { Clock, PencilLine } from "lucide-react";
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

  if (mode === "new") {
    return (
      <details className="mt-6 border-s-2 border-hairline bg-paper px-4 py-3">
        <summary className="cursor-pointer text-xs font-medium text-lapis-ink hover:underline">
          {t(strings, "contribute.modify_existing_toggle")}
        </summary>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-xs leading-relaxed text-ink-muted">
            {t(strings, "contribute.modify_existing_help")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!hasExisting}
              onClick={() => onSelectMode("earlier_trace")}
              className="fs-button-secondary cursor-pointer px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t(strings, "contribute.mode_earlier_short")}
            </button>
            <button
              type="button"
              disabled={!hasExisting}
              onClick={() => onSelectMode("correction")}
              className="fs-button-secondary cursor-pointer px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t(strings, "contribute.mode_correction_short")}
            </button>
          </div>
        </div>
      </details>
    );
  }

  return (
    <div className="fs-surface mt-6 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="fs-control flex flex-wrap items-center gap-1 bg-stone-warm/70 p-1 text-xs">
        <button
          type="button"
          onClick={() => onSelectMode("new")}
          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-ink-muted transition-colors hover:text-ink"
        >
          <span>{t(strings, "contribute.mode_new_short")}</span>
        </button>

        <button
          type="button"
          disabled={!hasExisting}
          onClick={() => onSelectMode("earlier_trace")}
          aria-pressed={mode === "earlier_trace"}
          className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            mode === "earlier_trace"
              ? "rounded-md bg-ink font-semibold text-paper shadow-sm"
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
              ? "rounded-md bg-ink font-semibold text-paper shadow-sm"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(strings, "contribute.mode_correction_short")}</span>
        </button>
      </div>

      {hasExisting && (
        <label className="flex min-w-0 items-center gap-2 text-xs text-ink-muted sm:min-w-[260px]">
          <span className="shrink-0 font-medium text-ink">
            {t(strings, "contribute.select_existing_trend")}
          </span>
          <select
            aria-label={t(strings, "contribute.select_existing_trend")}
            value={targetTrendId ?? options[0].id}
            onChange={(e) => onSelectTrend(e.target.value)}
            className="fs-control min-w-0 flex-1 bg-paper px-2.5 py-1.5 text-xs text-ink"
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
