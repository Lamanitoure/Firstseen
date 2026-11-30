import React from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import type { ValidateTrendResult } from "../../../core/validator";
import { t, tf } from "../../i18n";

interface ExportValidationAsideProps {
  strings: Record<string, string>;
  validation: ValidateTrendResult;
  yamlOutput: string;
  copied: boolean;
  issueHref: string | null;
  topSlot?: React.ReactNode;
  onCopy: () => void;
}

export const ExportValidationAside: React.FC<ExportValidationAsideProps> = ({
  strings,
  validation,
  yamlOutput,
  copied,
  issueHref,
  topSlot,
  onCopy,
}) => {
  return (
    <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
      {topSlot}
      <div className="border border-hairline bg-surface p-5">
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

        <pre className="max-h-[500px] overflow-auto border border-stage-border bg-stage-elevated p-3 font-mono-tabular text-xs leading-relaxed text-stage-ink">
          {yamlOutput}
        </pre>
      </div>
    </aside>
  );
};
