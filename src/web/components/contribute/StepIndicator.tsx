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
      className="flex gap-1 overflow-x-auto border-b border-hairline"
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
            className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 py-3 text-start text-xs transition-colors ${
              isCurrent
                ? "border-lapis font-semibold text-ink"
                : "border-transparent text-ink-muted hover:border-hairline hover:text-ink"
            }`}
          >
            <span className="whitespace-nowrap">
              <span className="font-mono-tabular me-2 opacity-65">0{step}.</span>
              {t(strings, key)}
            </span>
            {count > 0 && (
              <span
                className={`flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full px-1 font-mono-tabular text-[10px] ${
                  isCurrent
                    ? "bg-ochre-bright text-ink"
                    : "bg-ochre-ink text-paper"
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
