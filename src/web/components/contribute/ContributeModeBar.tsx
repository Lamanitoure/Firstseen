import React from "react";
import { Clock, FilePlus2, PencilLine } from "lucide-react";
import type { ContributionMode } from "../../../submissions/types";
import { t } from "../../i18n";

export type { ExistingTrendOption } from "./ExistingTrendPicker";

interface ContributeModeBarProps {
  activeIntent: ContributionMode;
  hasExisting: boolean;
  strings: Record<string, string>;
  onSelectIntent: (nextIntent: ContributionMode) => void;
}

/** Mutually exclusive contribution mode selector for new records vs. existing record workflows. */
export const ContributeModeBar: React.FC<ContributeModeBarProps> = ({
  activeIntent,
  hasExisting,
  strings,
  onSelectIntent,
}) => {
  const modeButtonClass = (isActive: boolean) =>
    `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-lapis disabled:cursor-not-allowed disabled:opacity-40 sm:justify-start ${
      isActive
        ? "border-ink bg-ink text-paper"
        : "border-limestone bg-limestone/80 text-ink hover:border-ink-muted/45 hover:bg-limestone"
    }`;

  return (
    <div
      role="group"
      aria-label={t(strings, "contribute.existing_alternative_eyebrow")}
      className="mt-7 flex max-w-4xl flex-col gap-2 border-t border-hairline pt-4 sm:flex-row sm:flex-wrap sm:items-center"
    >
      <button
        type="button"
        aria-pressed={activeIntent === "new"}
        onClick={() => onSelectIntent("new")}
        className={modeButtonClass(activeIntent === "new")}
      >
        <FilePlus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t(strings, "contribute.mode_new_short")}</span>
      </button>

      <button
        type="button"
        disabled={!hasExisting}
        aria-pressed={activeIntent === "earlier_trace"}
        onClick={() => onSelectIntent("earlier_trace")}
        className={modeButtonClass(activeIntent === "earlier_trace")}
      >
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t(strings, "contribute.mode_earlier_short")}</span>
      </button>

      <button
        type="button"
        disabled={!hasExisting}
        aria-pressed={activeIntent === "correction"}
        onClick={() => onSelectIntent("correction")}
        className={modeButtonClass(activeIntent === "correction")}
      >
        <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t(strings, "contribute.mode_correction_short")}</span>
      </button>
    </div>
  );
};
