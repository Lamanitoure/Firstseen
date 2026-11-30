import React from "react";
import { t } from "../../i18n";
import type { WizardStep } from "./contributeDraft";

interface StepIndicatorProps {
  activeStep: WizardStep;
  issueCounts: Record<WizardStep, number>;
  strings: Record<string, string>;
  onSelectStep: (step: WizardStep) => void;
}

const STEPS: Array<{ step: WizardStep; key: string }> = [
  { step: 1, key: "contribute.wizard_step1" },
  { step: 2, key: "contribute.wizard_step2" },
  { step: 3, key: "contribute.wizard_step3" },
];

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  activeStep,
  issueCounts,
  strings,
  onSelectStep,
}) => {
  return (
    <div
      role="tablist"
      aria-label={t(strings, "contribute.title")}
      className="grid gap-2 sm:grid-cols-3"
    >
      {STEPS.map(({ step, key }) => {
        const isCurrent = activeStep === step;
        const count = issueCounts[step];
        return (
          <button
            key={step}
            type="button"
            role="tab"
            aria-selected={isCurrent}
            onClick={() => onSelectStep(step)}
            className={`flex cursor-pointer items-center justify-between gap-2 border px-4 py-3 text-start text-xs transition-colors ${
              isCurrent
                ? "rounded-xl border-ink bg-ink font-semibold text-paper shadow-sm"
                : "fs-surface text-ink hover:border-ink/40"
            }`}
          >
            <span className="truncate">
              <span className="font-mono-tabular me-2 opacity-75">0{step}.</span>
              {t(strings, key)}
            </span>
            {count > 0 && (
              <span
                className={`shrink-0 font-mono-tabular text-[11px] ${
                  isCurrent ? "text-ochre-bright dark:text-ochre" : "text-ochre-ink"
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
