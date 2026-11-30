import React from "react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import type { Trend } from "../../../schema/trend.schema";
import { t } from "../../i18n";
import {
  inspectMissingPivotFields,
  type PivotFieldEdits,
} from "./moderationPivotUtils";

interface ModerationPivotEditorProps {
  candidate: Trend;
  defaultLocale?: string;
  sourceLocale?: string;
  strings: Record<string, string>;
  edits: PivotFieldEdits;
  open: boolean;
  onToggleOpen: () => void;
  onChangeEdits: (next: PivotFieldEdits) => void;
}

function pickSourceSample(
  record: Record<string, string>,
  defaultLocale: string,
  sourceLocale?: string
): string {
  if (sourceLocale && record[sourceLocale]?.trim()) {
    return record[sourceLocale].trim();
  }
  for (const [code, value] of Object.entries(record)) {
    if (code !== defaultLocale && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

export const ModerationPivotEditor: React.FC<ModerationPivotEditorProps> = ({
  candidate,
  defaultLocale = "en",
  sourceLocale,
  strings,
  edits,
  open,
  onToggleOpen,
  onChangeEdits,
}) => {
  const spec = inspectMissingPivotFields(candidate, defaultLocale);

  return (
    <div className="mt-4 border border-ochre-ink/40 bg-paper p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-ochre-ink">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t(strings, "moderation.missing_pivot_warning")}</span>
        </div>

        <button
          type="button"
          aria-expanded={open}
          onClick={onToggleOpen}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-lapis-ink hover:underline"
        >
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{t(strings, "moderation.pivot_editor_toggle")}</span>
        </button>
      </div>

      {open && (
        <div className="mt-3 space-y-3 border-t border-hairline pt-3 text-xs">
          <p className="text-ink-muted">
            {t(strings, "moderation.pivot_editor_desc")}
          </p>

          {spec.missingTrendName && (
            <label className="block font-medium text-ink">
              <span>{t(strings, "moderation.pivot_field_name")}</span>
              {pickSourceSample(candidate.names, defaultLocale, sourceLocale) && (
                <span className="mt-0.5 block font-normal text-ink-muted">
                  {pickSourceSample(candidate.names, defaultLocale, sourceLocale)}
                </span>
              )}
              <input
                type="text"
                value={edits.trendName}
                onChange={(e) =>
                  onChangeEdits({ ...edits, trendName: e.target.value })
                }
                className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-xs text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          )}

          {spec.missingTrendSummary && (
            <label className="block font-medium text-ink">
              <span>{t(strings, "moderation.pivot_field_summary")}</span>
              {pickSourceSample(
                candidate.summary,
                defaultLocale,
                sourceLocale
              ) && (
                <span className="mt-0.5 block font-normal text-ink-muted">
                  {pickSourceSample(
                    candidate.summary,
                    defaultLocale,
                    sourceLocale
                  )}
                </span>
              )}
              <textarea
                rows={2}
                value={edits.trendSummary}
                onChange={(e) =>
                  onChangeEdits({ ...edits, trendSummary: e.target.value })
                }
                className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-xs text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          )}

          {spec.missingContentIds.map((contentId) => {
            const step = candidate.contents.find((c) => c.id === contentId);
            if (!step) return null;
            const sample = pickSourceSample(
              step.title,
              defaultLocale,
              sourceLocale
            );
            return (
              <label key={`pivot-step-${contentId}`} className="block font-medium text-ink">
                <span>
                  {t(strings, "moderation.pivot_field_step_title")} ({contentId})
                </span>
                {sample && (
                  <span className="mt-0.5 block font-normal text-ink-muted">
                    {sample}
                  </span>
                )}
                <input
                  type="text"
                  value={edits.contentTitles[contentId] ?? ""}
                  onChange={(e) =>
                    onChangeEdits({
                      ...edits,
                      contentTitles: {
                        ...edits.contentTitles,
                        [contentId]: e.target.value,
                      },
                    })
                  }
                  className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-xs text-ink focus:border-lapis focus:outline-none"
                />
              </label>
            );
          })}

          {spec.missingClaimIds.map((claimId) => {
            const claim = candidate.claims.find((c) => c.id === claimId);
            if (!claim) return null;
            const sample = pickSourceSample(
              claim.text,
              defaultLocale,
              sourceLocale
            );
            return (
              <label key={`pivot-claim-${claimId}`} className="block font-medium text-ink">
                <span>
                  {t(strings, "moderation.pivot_field_claim_text")} ({claimId})
                </span>
                {sample && (
                  <span className="mt-0.5 block font-normal text-ink-muted">
                    {sample}
                  </span>
                )}
                <textarea
                  rows={2}
                  value={edits.claimTexts[claimId] ?? ""}
                  onChange={(e) =>
                    onChangeEdits({
                      ...edits,
                      claimTexts: {
                        ...edits.claimTexts,
                        [claimId]: e.target.value,
                      },
                    })
                  }
                  className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-xs text-ink focus:border-lapis focus:outline-none"
                />
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
};
