import React from "react";
import { Clock, FilePenLine, RotateCcw } from "lucide-react";
import type { ContributionMode } from "../../../submissions/types";
import { t } from "../../i18n";

interface ExistingRecordWorkflowContextProps {
  mode: Extract<ContributionMode, "correction" | "earlier_trace">;
  recordTitle: string;
  strings: Record<string, string>;
  onChangeRecord: () => void;
}

/** Explains the targeted workflow before a contributor edits the pre-filled dossier. */
export const ExistingRecordWorkflowContext: React.FC<
  ExistingRecordWorkflowContextProps
> = ({ mode, recordTitle, strings, onChangeRecord }) => {
  const isEarlierTrace = mode === "earlier_trace";
  const Icon = isEarlierTrace ? Clock : FilePenLine;

  return (
    <section
      aria-labelledby="existing-record-workflow-title"
      className="fs-surface mt-6 border-s-2 border-lapis p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lapis-pale text-lapis-ink">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-lapis-ink">
              {t(strings, "contribute.workflow_target_label")}
            </p>
            <h2
              id="existing-record-workflow-title"
              className="mt-1 font-display text-xl font-semibold text-ink"
            >
              {recordTitle}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onChangeRecord}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {t(strings, "contribute.change_existing_record")}
        </button>
      </div>

      <div className="mt-4 border-t border-hairline pt-4">
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t(
            strings,
            isEarlierTrace
              ? "contribute.workflow_earlier_description"
              : "contribute.workflow_correction_description"
          )}
        </p>
        <p className="mt-3 text-sm font-medium text-ink">
          <span className="me-2 text-lapis-ink">
            {t(strings, "contribute.workflow_next_label")}
          </span>
          {t(
            strings,
            isEarlierTrace
              ? "contribute.workflow_earlier_next"
              : "contribute.workflow_correction_next"
          )}
        </p>
      </div>
    </section>
  );
};
