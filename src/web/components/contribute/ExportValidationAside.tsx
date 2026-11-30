import React from "react";
import { Check, ChevronDown, ChevronUp, Code2, Copy, ExternalLink } from "lucide-react";
import type { ValidateTrendResult } from "../../../core/validator";
import { t, tf } from "../../i18n";

interface ExportValidationAsideProps {
  strings: Record<string, string>;
  validation: ValidateTrendResult;
  yamlOutput: string;
  copied: boolean;
  issueHref: string | null;
  showTechnical: boolean;
  onToggleTechnical: () => void;
  topSlot?: React.ReactNode;
  submissionSlot?: React.ReactNode;
  onCopy: () => void;
}

export const ExportValidationAside: React.FC<ExportValidationAsideProps> = ({
  strings,
  validation,
  yamlOutput,
  copied,
  issueHref,
  showTechnical,
  onToggleTechnical,
  topSlot,
  submissionSlot,
  onCopy,
}) => {
  return (
    <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
      {submissionSlot}
      {topSlot}

      <div className="border border-hairline bg-surface">
        <button
          type="button"
          aria-expanded={showTechnical}
          onClick={onToggleTechnical}
          className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-start text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "contribute.technical_preview_toggle")}</span>
          </span>
          {showTechnical ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {showTechnical && (
          <div className="space-y-4 border-t border-hairline p-4">
            <div className="border border-hairline bg-paper p-3">
              {validation.valid ? (
                <p className="font-mono-tabular text-xs font-semibold text-forest-ink">
                  {t(strings, "contribute.validation_ok")}
                </p>
              ) : (
                <ul className="space-y-1.5 font-mono-tabular text-xs text-ochre-ink">
                  {validation.issues.map((issue, idx) => (
                    <li key={`${issue.code}-${idx}`}>
                      [{issue.code}] {issue.path || t(strings, "contribute.root_label")}:{" "}
                      {tf(strings, `validation.${issue.code}`, issue.params, issue.message)}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border border-stage-border bg-stage p-4 text-stage-ink">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onCopy}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap bg-lapis px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {copied
                      ? t(strings, "contribute.copied")
                      : t(strings, "contribute.copy_yaml")}
                  </span>
                </button>

                {issueHref && (
                  <a
                    href={issueHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap border border-stage-border bg-stage-elevated px-3 py-1.5 text-xs font-medium text-stage-ink transition-colors hover:border-lapis-bright"
                  >
                    <span>{t(strings, "contribute.open_issue")}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              <pre className="max-h-[420px] overflow-auto border border-stage-border bg-stage-elevated p-3 font-mono-tabular text-xs leading-relaxed text-stage-ink">
                {yamlOutput}
              </pre>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
