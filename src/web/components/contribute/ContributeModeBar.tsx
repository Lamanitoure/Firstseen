import React, { useState } from "react";
import { Clock, PencilLine } from "lucide-react";
import type { ContributionMode } from "../../../submissions/types";
import { t } from "../../i18n";
import {
  ExistingTrendPicker,
  type ExistingTrendOption,
} from "./ExistingTrendPicker";

export type { ExistingTrendOption } from "./ExistingTrendPicker";

interface ContributeModeBarProps {
  mode: ContributionMode;
  targetTrendId?: string;
  options: ExistingTrendOption[];
  strings: Record<string, string>;
  onSelectMode: (nextMode: ContributionMode) => void;
  onSelectExistingMode: (
    nextMode: Extract<ContributionMode, "correction" | "earlier_trace">,
    trendId: string
  ) => void;
  onSelectTrend: (nextTrendId: string) => void;
}

export const ContributeModeBar: React.FC<ContributeModeBarProps> = ({
  mode,
  targetTrendId,
  options,
  strings,
  onSelectMode,
  onSelectExistingMode,
  onSelectTrend,
}) => {
  const hasExisting = options.length > 0;
  const [pendingMode, setPendingMode] = useState<
    Extract<ContributionMode, "correction" | "earlier_trace"> | null
  >(null);
  const [selectedTrendId, setSelectedTrendId] = useState("");
  const selectingEarlierTrace = pendingMode === "earlier_trace";

  if (mode === "new") {
    return (
      <section className="fs-surface mt-6 overflow-hidden">
        <div className="border-b border-hairline bg-stone-warm/70 px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-lapis-ink">
            {t(strings, "contribute.existing_alternative_eyebrow")}
          </p>
          <p className="mt-1 font-display text-xl font-semibold text-ink">
            {t(strings, "contribute.existing_alternative_prompt")}
          </p>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <button
            type="button"
            disabled={!hasExisting}
            onClick={() => setPendingMode("earlier_trace")}
            className={`min-h-36 rounded-xl border p-5 text-start transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              pendingMode === "earlier_trace"
                ? "border-lapis bg-lapis text-paper shadow-sm"
                : "border-lapis/45 bg-lapis/10 text-ink hover:border-lapis hover:bg-lapis/15"
            }`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Clock
                className={`h-4 w-4 ${
                  pendingMode === "earlier_trace" ? "text-paper" : "text-lapis-ink"
                }`}
                aria-hidden="true"
              />
              {t(strings, "contribute.mode_earlier_short")}
            </span>
            <span
              className={`mt-2 block text-xs leading-relaxed ${
                pendingMode === "earlier_trace" ? "text-paper/80" : "text-ink-muted"
              }`}
            >
              {t(strings, "contribute.mode_earlier_description")}
            </span>
          </button>
          <button
            type="button"
            disabled={!hasExisting}
            onClick={() => setPendingMode("correction")}
            className={`min-h-36 rounded-xl border p-5 text-start transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              pendingMode === "correction"
                ? "border-lapis bg-lapis text-paper shadow-sm"
                : "border-hairline bg-stone-warm text-ink hover:border-lapis hover:bg-surface"
            }`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <PencilLine
                className={`h-4 w-4 ${
                  pendingMode === "correction" ? "text-paper" : "text-lapis-ink"
                }`}
                aria-hidden="true"
              />
              {t(strings, "contribute.mode_correction_short")}
            </span>
            <span
              className={`mt-2 block text-xs leading-relaxed ${
                pendingMode === "correction" ? "text-paper/80" : "text-ink-muted"
              }`}
            >
              {t(strings, "contribute.mode_correction_description")}
            </span>
          </button>
        </div>
        {pendingMode && (
          <div className="fs-surface mt-3 flex flex-wrap items-end gap-3 border-s-2 border-lapis p-4">
            <div className="w-full" aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-lapis-ink">
                {t(strings, "contribute.workflow_select_record_label")}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {selectingEarlierTrace
                  ? t(strings, "contribute.title_earlier_trace")
                  : t(strings, "contribute.title_correction")}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {t(
                  strings,
                  selectingEarlierTrace
                    ? "contribute.select_existing_for_earlier_trace"
                    : "contribute.select_existing_for_correction"
                )}
              </p>
            </div>
            <ExistingTrendPicker
              options={options}
              value={selectedTrendId}
              strings={strings}
              onChange={setSelectedTrendId}
              className="contents"
            />
            <button
              type="button"
              disabled={!selectedTrendId}
              onClick={() => onSelectExistingMode(pendingMode, selectedTrendId)}
              className="fs-button-primary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t(
                strings,
                selectingEarlierTrace
                  ? "contribute.mode_earlier_short"
                  : "contribute.mode_correction_short"
              )}
            </button>
          </div>
        )}
      </section>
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
            value={targetTrendId ?? ""}
            onChange={(e) => onSelectTrend(e.target.value)}
            className="fs-control min-w-0 flex-1 bg-paper px-2.5 py-1.5 text-xs text-ink"
          >
            {!targetTrendId && (
              <option value="" disabled>
                {t(strings, "contribute.select_existing_placeholder")}
              </option>
            )}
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
