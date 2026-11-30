import React from "react";
import { Plus } from "lucide-react";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import type { DerivationDraft } from "./contributeDraft";

interface ClipDerivationEditorProps {
  stepId: string;
  derivesFrom: DerivationDraft[];
  candidateParents: string[];
  stepLabels?: Map<string, string>;
  config: AppConfig;
  strings: Record<string, string>;
  onChange: (next: DerivationDraft[]) => void;
}

export const ClipDerivationEditor: React.FC<ClipDerivationEditorProps> = ({
  stepId,
  derivesFrom,
  candidateParents,
  stepLabels,
  config,
  strings,
  onChange,
}) => {
  return (
    <div className="space-y-2 border-t border-hairline pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">
          {t(strings, "contribute.derives_from")}
        </span>
        {candidateParents.length > 0 && (
          <button
            type="button"
            onClick={() =>
              onChange([
                ...derivesFrom,
                {
                  id: candidateParents[0],
                  type: config.taxonomy.derive_types[0]?.id ?? "copy",
                },
              ])
            }
            className="inline-flex cursor-pointer items-center gap-1 border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:border-ink"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>{t(strings, "contribute.add_derivation")}</span>
          </button>
        )}
      </div>

      {derivesFrom.map((edge, eIdx) => (
        <div
          key={`${stepId}-edge-${eIdx}`}
          className="grid items-end gap-2 sm:grid-cols-12"
        >
          <label className="block text-xs font-medium text-ink sm:col-span-5">
            {t(strings, "contribute.parent_step")}
            <select
              value={edge.id}
              onChange={(e) =>
                onChange(
                  derivesFrom.map((d, i) =>
                    i === eIdx ? { ...d, id: e.target.value } : d
                  )
                )
              }
              className="mt-1 w-full border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink"
            >
              {candidateParents.map((pid) => (
                <option key={pid} value={pid}>
                  {stepLabels?.get(pid) ?? pid}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-ink sm:col-span-5">
            {t(strings, "contribute.derive_type")}
            <select
              value={edge.type}
              onChange={(e) =>
                onChange(
                  derivesFrom.map((d, i) =>
                    i === eIdx ? { ...d, type: e.target.value } : d
                  )
                )
              }
              className="mt-1 w-full border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink"
            >
              {config.taxonomy.derive_types.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {t(strings, `derive.${dt.id}`, dt.id)}
                </option>
              ))}
            </select>
          </label>

          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => onChange(derivesFrom.filter((_, i) => i !== eIdx))}
              aria-label={`${t(strings, "contribute.remove")} ${stepId} -> ${edge.id}`}
              className="w-full cursor-pointer border border-hairline bg-surface px-2 py-1.5 text-xs text-ochre-ink hover:border-ochre-ink"
            >
              {t(strings, "contribute.remove")}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
