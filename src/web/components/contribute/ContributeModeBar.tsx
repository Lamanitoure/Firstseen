import React, { useEffect, useState } from "react";
import { ArrowRight, ChevronUp, Clock, PencilLine } from "lucide-react";
import type { ContributionMode } from "../../../submissions/types";
import { t } from "../../i18n";
import {
  togglePendingExistingMode,
  type PendingExistingMode,
} from "./draftWorkflow";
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
    nextMode: PendingExistingMode,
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
  const [pendingMode, setPendingMode] = useState<PendingExistingMode | null>(
    null
  );
  const [selectedTrendId, setSelectedTrendId] = useState("");
  const selectingEarlierTrace = pendingMode === "earlier_trace";

  const handleTogglePendingMode = (nextMode: PendingExistingMode) => {
    setPendingMode((current) => {
      const resolved = togglePendingExistingMode(current, nextMode);
      if (resolved === null) {
        setSelectedTrendId("");
      }
      return resolved;
    });
  };

  const handleCollapse = () => {
    setPendingMode(null);
    setSelectedTrendId("");
  };

  useEffect(() => {
    if (!pendingMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPendingMode(null);
        setSelectedTrendId("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingMode]);

  if (mode === "new") {
    return (
      <section className="mt-7 max-w-4xl border-t border-hairline pt-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-muted">
            {t(strings, "contribute.existing_alternative_prompt")}
          </p>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={!hasExisting}
              aria-expanded={pendingMode === "earlier_trace"}
              onClick={() => handleTogglePendingMode("earlier_trace")}
              className={`inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-lapis disabled:cursor-not-allowed disabled:opacity-40 sm:justify-start ${
                pendingMode === "earlier_trace"
                  ? "border-ink bg-ink text-paper"
                  : "border-limestone bg-limestone/80 text-ink hover:border-ink-muted/45 hover:bg-limestone"
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t(strings, "contribute.mode_earlier_short")}</span>
            </button>

            <button
              type="button"
              disabled={!hasExisting}
              aria-expanded={pendingMode === "correction"}
              onClick={() => handleTogglePendingMode("correction")}
              className={`inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-lapis disabled:cursor-not-allowed disabled:opacity-40 sm:justify-start ${
                pendingMode === "correction"
                  ? "border-ink bg-ink text-paper"
                  : "border-limestone bg-limestone/80 text-ink hover:border-ink-muted/45 hover:bg-limestone"
              }`}
            >
              <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t(strings, "contribute.mode_correction_short")}</span>
            </button>
          </div>
        </div>

        {pendingMode && (
          <div className="mt-4 rounded-lg border border-hairline bg-stone-warm/60 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-medium text-ink" aria-live="polite">
                {t(
                  strings,
                  selectingEarlierTrace
                    ? "contribute.select_existing_for_earlier_trace"
                    : "contribute.select_existing_for_correction"
                )}
              </p>

              <button
                type="button"
                onClick={handleCollapse}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-limestone bg-surface px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-ink-muted/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-lapis"
              >
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(strings, "contribute.collapse_existing_panel")}</span>
              </button>
            </div>

            <ExistingTrendPicker
              options={options}
              value={selectedTrendId}
              strings={strings}
              onChange={setSelectedTrendId}
              className="mt-3.5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
              fieldClassName="block"
              controlClassName="h-9 px-3 py-1.5 text-xs"
              actionSlot={
                <button
                  type="button"
                  disabled={!selectedTrendId}
                  onClick={() =>
                    onSelectExistingMode(pendingMode, selectedTrendId)
                  }
                  className="fs-button-primary inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-4 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>{t(strings, "contribute.continue_to_existing")}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </button>
              }
            />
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
