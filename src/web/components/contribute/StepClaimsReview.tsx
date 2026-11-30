import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { getLanguageName } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import type { ClaimDraft, CreatorDraft } from "./contributeDraft";
import { SourceListEditor } from "./SourceListEditor";
import type { UrlCheckEntry } from "./useUrlChecker";

interface StepClaimsReviewProps {
  lang: string;
  orderedLocales: string[];
  config: AppConfig;
  strings: Record<string, string>;
  creators: CreatorDraft[];
  claims: ClaimDraft[];
  stepIds: string[];
  stepLabels?: Map<string, string>;
  showTechnical: boolean;
  getUrlEntry?: (url: string) => UrlCheckEntry | null;
  onScheduleUrlCheck?: (url: string) => void;
  onBlurUrlCheck?: (url: string) => void;
  onAddClaim: () => void;
  onUpdateClaim: (index: number, patch: Partial<ClaimDraft>) => void;
  onRemoveClaim: (index: number) => void;
}

export const StepClaimsReview: React.FC<StepClaimsReviewProps> = ({
  lang,
  orderedLocales,
  config,
  strings,
  creators,
  claims,
  stepIds,
  stepLabels,
  showTechnical,
  getUrlEntry,
  onScheduleUrlCheck,
  onBlurUrlCheck,
  onAddClaim,
  onUpdateClaim,
  onRemoveClaim,
}) => {
  const [showAllLocales, setShowAllLocales] = useState(false);

  const localeTag = (code: string) => {
    if (code === lang) {
      return t(strings, "contribute.active_locale_tag");
    }
    if (code === config.default_locale) {
      return t(strings, "contribute.pivot_locale_tag");
    }
    return t(strings, "contribute.optional_tag");
  };

  return (
    <section className="space-y-4 border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
        <h2 className="font-display text-xl font-semibold text-ink">
          {t(strings, "contribute.section_claims")}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {orderedLocales.length > 2 && claims.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllLocales((v) => !v)}
              className="cursor-pointer text-xs text-lapis-ink hover:underline"
            >
              {showAllLocales
                ? t(strings, "contribute.hide_extra_locales")
                : `${t(strings, "contribute.show_all_locales")} (${orderedLocales.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={onAddClaim}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "contribute.add_claim")}</span>
          </button>
        </div>
      </div>

      {claims.length === 0 ? (
        <p className="border border-hairline bg-paper p-5 text-sm text-ink-muted">
          {t(strings, "contribute.claims_empty")}
        </p>
      ) : (
        <div className="space-y-4">
          {claims.map((claim, cIdx) => {
            const visibleLocales = showAllLocales
              ? orderedLocales
              : orderedLocales.filter(
                  (code) =>
                    code === config.default_locale ||
                    code === lang ||
                    Boolean((claim.text[code] ?? "").trim())
                );

            return (
              <div
                key={`claim-card-${cIdx}`}
                className="space-y-3 border border-hairline bg-paper p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ochre-ink">
                    {showTechnical
                      ? claim.id || `k${cIdx + 1}`
                      : `${t(strings, "contribute.human_claim_label")} ${cIdx + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveClaim(cIdx)}
                    aria-label={`${t(strings, "contribute.remove")} ${claim.id}`}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs text-ochre-ink hover:underline"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>{t(strings, "contribute.remove")}</span>
                  </button>
                </div>

                <div
                  className={`grid gap-3 ${
                    showTechnical ? "sm:grid-cols-3" : "sm:grid-cols-2"
                  }`}
                >
                  {showTechnical && (
                    <label className="block text-xs font-medium text-ink">
                      {t(strings, "contribute.claim_id")}
                      <input
                        type="text"
                        value={claim.id}
                        onChange={(e) => onUpdateClaim(cIdx, { id: e.target.value })}
                        className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                      />
                    </label>
                  )}
                  <label className="block text-xs font-medium text-ink">
                    {t(strings, "contribute.claim_by")}
                    <select
                      value={claim.by}
                      onChange={(e) => onUpdateClaim(cIdx, { by: e.target.value })}
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                    >
                      {creators.map((c, idx) => (
                        <option key={c.id} value={c.id}>
                          {showTechnical
                            ? c.display
                              ? `${c.display} (${c.id})`
                              : c.id
                            : c.display ||
                              `${t(strings, "contribute.human_creator_label")} ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-ink">
                    {t(strings, "contribute.certainty")}
                    <select
                      value={claim.certainty}
                      onChange={(e) =>
                        onUpdateClaim(cIdx, { certainty: e.target.value })
                      }
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                    >
                      {config.taxonomy.certainty_levels.map((c) => (
                        <option key={c.id} value={c.id}>
                          {t(strings, `certainty.${c.id}`, c.id)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {visibleLocales.map((code) => (
                    <label
                      key={`claim-${cIdx}-text-${code}`}
                      className="block text-xs font-medium text-ink"
                    >
                      {t(strings, "contribute.claim_text")} —{" "}
                      {getLanguageName(code, lang)} ({localeTag(code)})
                      <textarea
                        rows={2}
                        value={claim.text[code] ?? ""}
                        onChange={(e) =>
                          onUpdateClaim(cIdx, {
                            text: { ...claim.text, [code]: e.target.value },
                          })
                        }
                        className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                      />
                    </label>
                  ))}
                </div>

                {stepIds.length > 0 && (
                  <div>
                    <span className="block text-xs font-medium text-ink">
                      {t(strings, "contribute.contradicted_by")}
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {stepIds.map((sid) => {
                        const checked = claim.contradicted_by.includes(sid);
                        return (
                          <label
                            key={`claim-${cIdx}-contra-${sid}`}
                            className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-surface px-2.5 py-1 text-xs text-ink"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...claim.contradicted_by, sid]
                                  : claim.contradicted_by.filter((x) => x !== sid);
                                onUpdateClaim(cIdx, { contradicted_by: next });
                              }}
                            />
                            <span>{stepLabels?.get(sid) ?? sid}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <SourceListEditor
                  idPrefix={claim.id}
                  sources={claim.sources}
                  config={config}
                  strings={strings}
                  getUrlEntry={getUrlEntry}
                  onScheduleUrlCheck={onScheduleUrlCheck}
                  onBlurUrlCheck={onBlurUrlCheck}
                  onChange={(next) => onUpdateClaim(cIdx, { sources: next })}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
