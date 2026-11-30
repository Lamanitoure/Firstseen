import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import { ClipDerivationEditor } from "./ClipDerivationEditor";
import { ClipMediaFields } from "./ClipMediaFields";
import type { ContentDraft } from "./contributeDraft";

interface ArchiveDetailsDrawerProps {
  step: ContentDraft;
  candidateParents: string[];
  stepLabels: Map<string, string>;
  config: AppConfig;
  strings: Record<string, string>;
  showTechnical: boolean;
  onUpdateStep: (patch: Partial<ContentDraft>) => void;
}

export const ArchiveDetailsDrawer: React.FC<ArchiveDetailsDrawerProps> = ({
  step,
  candidateParents,
  stepLabels,
  config,
  strings,
  showTechnical,
  onUpdateStep,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-t border-hairline pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-lapis-ink hover:underline"
      >
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{t(strings, "contribute.archive_details_toggle")}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-4 border border-hairline bg-surface p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.date_precision")}
              <select
                value={step.date_precision}
                onChange={(e) => onUpdateStep({ date_precision: e.target.value })}
                className="mt-1 w-full border border-hairline bg-paper px-3 py-1.5 text-sm text-ink"
              >
                {config.taxonomy.date_precision.map((dp) => (
                  <option key={dp.id} value={dp.id}>
                    {t(strings, `date_precision.${dp.id}`, dp.id)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.country_meaning")}
              <select
                value={step.country_meaning}
                disabled={!step.country.trim()}
                onChange={(e) => onUpdateStep({ country_meaning: e.target.value })}
                className="mt-1 w-full border border-hairline bg-paper px-3 py-1.5 text-sm text-ink disabled:opacity-50"
              >
                {config.taxonomy.country_meaning.map((cm) => (
                  <option key={cm.id} value={cm.id}>
                    {t(strings, `country_meaning.${cm.id}`, cm.id)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.availability")}
              <select
                value={step.availability}
                onChange={(e) => onUpdateStep({ availability: e.target.value })}
                className="mt-1 w-full border border-hairline bg-paper px-3 py-1.5 text-sm text-ink"
              >
                {config.taxonomy.availability_statuses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {t(strings, `availability.${a.id}`, a.id)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.archive_url")}
              <input
                type="url"
                value={step.archive_url}
                onChange={(e) => onUpdateStep({ archive_url: e.target.value })}
                placeholder="https://"
                className="mt-1 w-full border border-hairline bg-paper px-3 py-1.5 font-mono-tabular text-sm text-ink"
              />
            </label>
          </div>

          {showTechnical && (
            <ClipMediaFields
              step={step}
              strings={strings}
              onUpdate={onUpdateStep}
            />
          )}

          <ClipDerivationEditor
            stepId={step.id}
            derivesFrom={step.derives_from}
            candidateParents={candidateParents}
            stepLabels={stepLabels}
            config={config}
            strings={strings}
            onChange={(next) => onUpdateStep({ derives_from: next })}
          />
        </div>
      )}
    </div>
  );
};
