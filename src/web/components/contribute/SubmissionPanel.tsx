import React from "react";
import { AlertCircle, CheckCircle2, Info, Loader2, Send } from "lucide-react";
import type { ContributionMode } from "../../../submissions/types";
import { t } from "../../i18n";
import type { HumanDiagnostic, WizardStep } from "./contributeDraft";
import { TurnstileField } from "./TurnstileField";

interface SubmissionPanelProps {
  mode: ContributionMode;
  strings: Record<string, string>;
  diagnostics: HumanDiagnostic[];
  isValid: boolean;
  missingPivotLocales?: string[];
  sourceSignalId?: string;
  contributorNote: string;
  honeypot: string;
  turnstileSiteKey: string | null;
  turnstileToken: string;
  submitting: boolean;
  submitError: string | null;
  onChangeContributorNote: (v: string) => void;
  onChangeHoneypot: (v: string) => void;
  onChangeTurnstileToken: (v: string) => void;
  onSelectStep: (step: WizardStep) => void;
  onSubmit: () => void;
}

export const SubmissionPanel: React.FC<SubmissionPanelProps> = ({
  mode,
  strings,
  diagnostics,
  isValid,
  missingPivotLocales = [],
  sourceSignalId,
  contributorNote,
  honeypot,
  turnstileSiteKey,
  turnstileToken,
  submitting,
  submitError,
  onChangeContributorNote,
  onChangeHoneypot,
  onChangeTurnstileToken,
  onSelectStep,
  onSubmit,
}) => {
  const canSubmit =
    isValid && !submitting && (!turnstileSiteKey || turnstileToken.length > 0);
  const showNoteField =
    mode === "correction" || mode === "earlier_trace" || Boolean(sourceSignalId);

  return (
    <section className="space-y-4 border border-hairline bg-surface p-5">
      <div className="border-b border-hairline pb-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t(strings, "contribute.submit_section_title")}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {t(strings, "contribute.submit_section_desc")}
        </p>
      </div>

      {isValid ? (
        <div className="space-y-2">
          <div className="flex items-start gap-2 border border-hairline bg-paper p-3 text-xs text-forest-ink">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium">{t(strings, "contribute.human_ready")}</span>
          </div>

          {missingPivotLocales.length > 0 && (
            <div className="flex items-start gap-2 border border-hairline bg-paper p-3 text-xs text-lapis-ink">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(strings, "contribute.missing_pivot_notice")}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2 border border-hairline bg-paper p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ochre-ink">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t(strings, "contribute.human_missing_heading")}</span>
          </p>
          <ul className="space-y-1.5 text-xs text-ink">
            {diagnostics.slice(0, 6).map((item, idx) => (
              <li key={`${item.path}-${idx}`}>
                <button
                  type="button"
                  onClick={() => onSelectStep(item.step)}
                  className="cursor-pointer text-start text-ochre-ink underline-offset-4 hover:underline"
                >
                  {item.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showNoteField && (
        <label className="block text-xs font-medium text-ink">
          {t(strings, "contribute.moderator_note_label")}
          <textarea
            rows={2}
            value={contributorNote}
            onChange={(e) => onChangeContributorNote(e.target.value)}
            placeholder={t(strings, "contribute.moderator_note_placeholder")}
            className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-xs text-ink focus:border-lapis focus:outline-none"
          />
        </label>
      )}

      <TurnstileField
        honeypot={honeypot}
        turnstileSiteKey={turnstileSiteKey}
        onChangeHoneypot={onChangeHoneypot}
        onChangeTurnstileToken={onChangeTurnstileToken}
      />

      {submitError && (
        <p
          role="alert"
          className="border border-ochre-ink/40 bg-paper p-3 text-xs text-ochre-ink"
        >
          {submitError}
        </p>
      )}

      <button
        type="button"
        disabled={!canSubmit}
        onClick={onSubmit}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-ink px-4 py-2.5 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
      >
        {submitting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>
          {submitting
            ? t(strings, "contribute.submitting")
            : t(strings, "contribute.submit_cta")}
        </span>
      </button>
    </section>
  );
};
