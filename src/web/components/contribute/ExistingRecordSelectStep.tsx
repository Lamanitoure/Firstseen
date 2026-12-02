import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { t } from "../../i18n";
import type { PendingExistingMode } from "./draftWorkflow";
import {
  ExistingTrendPicker,
  type ExistingTrendOption,
} from "./ExistingTrendPicker";

interface ExistingRecordSelectStepProps {
  pendingMode: PendingExistingMode;
  options: ExistingTrendOption[];
  strings: Record<string, string>;
  onContinue: (trendId: string) => void;
  onCancel: () => void;
}

/** Focused Step 1 view shown instead of the new-trend form when targeting an existing record. */
export const ExistingRecordSelectStep: React.FC<
  ExistingRecordSelectStepProps
> = ({ pendingMode, options, strings, onContinue, onCancel }) => {
  const [selectedTrendId, setSelectedTrendId] = useState("");
  const selectingEarlierTrace = pendingMode === "earlier_trace";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <section
      aria-labelledby="existing-record-select-prompt"
      className="mt-6 max-w-4xl rounded-lg border border-hairline bg-stone-warm/60 p-5 sm:p-6"
    >
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lapis-ink">
          {t(strings, "contribute.workflow_select_record_label")}
        </p>
        <p
          id="existing-record-select-prompt"
          className="mt-1.5 text-sm font-medium text-ink"
        >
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
        className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        fieldClassName="block"
        controlClassName="h-9 px-3 py-1.5 text-xs"
        actionSlot={
          <button
            type="button"
            disabled={!selectedTrendId}
            onClick={() => onContinue(selectedTrendId)}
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
    </section>
  );
};
