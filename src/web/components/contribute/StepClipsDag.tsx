import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { getLanguageName, getLocalizedCountryOptions } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import {
  getPlatformDisplayName,
  resolvePlatformForUrlInput,
  sortPlatformsForContribution,
} from "../../utils/platformMeta";
import { ClipDerivationEditor } from "./ClipDerivationEditor";
import { ClipMediaFields } from "./ClipMediaFields";
import type { ContentDraft, CreatorDraft } from "./contributeDraft";
import { SourceListEditor } from "./SourceListEditor";
import { UrlHealthBadge } from "./UrlHealthBadge";
import type { UrlCheckEntry } from "./useUrlChecker";

interface StepClipsDagProps {
  lang: string;
  orderedLocales: string[];
  config: AppConfig;
  strings: Record<string, string>;
  creators: CreatorDraft[];
  contents: ContentDraft[];
  showTechnical: boolean;
  focusedStepIndex: number | null;
  getUrlEntry?: (url: string) => UrlCheckEntry | null;
  onScheduleUrlCheck?: (url: string) => void;
  onBlurUrlCheck?: (url: string) => void;
  onAddStep: () => void;
  onUpdateStep: (index: number, patch: Partial<ContentDraft>) => void;
  onRemoveStep: (index: number) => void;
}

export const StepClipsDag: React.FC<StepClipsDagProps> = ({
  lang,
  orderedLocales,
  config,
  strings,
  creators,
  contents,
  showTechnical,
  focusedStepIndex,
  getUrlEntry,
  onScheduleUrlCheck,
  onBlurUrlCheck,
  onAddStep,
  onUpdateStep,
  onRemoveStep,
}) => {
  const [showAllLocales, setShowAllLocales] = useState(false);
  const stepIds = contents.map((c) => c.id).filter(Boolean);
  const sortedPlatforms = useMemo(
    () => sortPlatformsForContribution(config.platforms),
    [config.platforms]
  );
  const countryOptions = useMemo(() => getLocalizedCountryOptions(lang), [lang]);

  const stepLabels = useMemo(() => {
    const map = new Map<string, string>();
    contents.forEach((step, idx) => {
      const title =
        (step.title[lang] ?? step.title[config.default_locale] ?? "").trim();
      const label = title
        ? `${t(strings, "contribute.human_step_prefix")} ${idx + 1} · ${title}`
        : `${t(strings, "contribute.human_step_prefix")} ${idx + 1}`;
      map.set(step.id, showTechnical ? `${label} (${step.id})` : label);
    });
    return map;
  }, [contents, lang, config.default_locale, strings, showTechnical]);

  const localeTag = (code: string) =>
    code === config.default_locale
      ? t(strings, "contribute.required_tag")
      : t(strings, "contribute.optional_tag");

  return (
    <section className="space-y-4 border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
        <h2 className="font-display text-xl font-semibold text-ink">
          {showTechnical
            ? t(strings, "contribute.section_steps")
            : t(strings, "contribute.human_section_steps")}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {orderedLocales.length > 2 && (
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
            onClick={onAddStep}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "contribute.add_step")}</span>
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {contents.map((step, sIdx) => {
          const candidateParents = stepIds.filter((id) => id !== step.id);
          const isFocusedNewTrace = focusedStepIndex === sIdx;
          const visibleLocales = showAllLocales
            ? orderedLocales
            : orderedLocales.filter(
                (code) =>
                  code === config.default_locale ||
                  code === lang ||
                  Boolean((step.title[code] ?? "").trim())
              );

          return (
            <div
              key={`step-card-${step.id}-${sIdx}`}
              className={`space-y-4 border bg-paper p-4 ${
                isFocusedNewTrace ? "border-lapis" : "border-hairline"
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2">
                <span className="text-xs font-semibold text-lapis-ink">
                  {isFocusedNewTrace
                    ? t(strings, "contribute.earlier_trace_card_heading")
                    : showTechnical
                      ? sIdx === 0
                        ? `t₀ · ${step.id || "c1"}`
                        : step.id || `c${sIdx + 1}`
                      : `${t(strings, "contribute.human_step_prefix")} ${sIdx + 1}`}
                </span>
                {contents.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveStep(sIdx)}
                    aria-label={`${t(strings, "contribute.remove")} ${step.id}`}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs text-ochre-ink hover:underline"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>{t(strings, "contribute.remove")}</span>
                  </button>
                )}
              </div>

              <div
                className={`grid gap-3 ${
                  showTechnical ? "sm:grid-cols-3" : "sm:grid-cols-2"
                }`}
              >
                {showTechnical && (
                  <label className="block text-xs font-medium text-ink">
                    {t(strings, "contribute.step_id")}
                    <input
                      type="text"
                      value={step.id}
                      onChange={(e) => onUpdateStep(sIdx, { id: e.target.value })}
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                    />
                  </label>
                )}

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.step_creator")}
                  <select
                    value={step.creator}
                    onChange={(e) => onUpdateStep(sIdx, { creator: e.target.value })}
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                  >
                    {creators.map((c, cIdx) => (
                      <option key={c.id} value={c.id}>
                        {showTechnical
                          ? c.display
                            ? `${c.display} (${c.id})`
                            : c.id
                          : c.display ||
                            `${t(strings, "contribute.human_creator_label")} ${cIdx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.certainty")}
                  <select
                    value={step.certainty}
                    onChange={(e) => onUpdateStep(sIdx, { certainty: e.target.value })}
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
                    key={`step-${sIdx}-title-${code}`}
                    className="block text-xs font-medium text-ink"
                  >
                    {t(strings, "contribute.step_title")} —{" "}
                    {getLanguageName(code, lang)} ({localeTag(code)})
                    <input
                      type="text"
                      value={step.title[code] ?? ""}
                      onChange={(e) =>
                        onUpdateStep(sIdx, {
                          title: { ...step.title, [code]: e.target.value },
                        })
                      }
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                    />
                  </label>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {visibleLocales.map((code) => (
                  <label
                    key={`step-${sIdx}-desc-${code}`}
                    className="block text-xs font-medium text-ink"
                  >
                    {t(strings, "contribute.step_description")} —{" "}
                    {getLanguageName(code, lang)}
                    <textarea
                      rows={2}
                      value={step.description[code] ?? ""}
                      onChange={(e) =>
                        onUpdateStep(sIdx, {
                          description: {
                            ...step.description,
                            [code]: e.target.value,
                          },
                        })
                      }
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                    />
                  </label>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.url")}
                  <input
                    type="url"
                    value={step.url}
                    onChange={(e) => {
                      const nextUrl = e.target.value;
                      const nextPlatform = resolvePlatformForUrlInput(
                        nextUrl,
                        step.platform,
                        config.platforms
                      );
                      onUpdateStep(sIdx, {
                        url: nextUrl,
                        platform: nextPlatform,
                      });
                      onScheduleUrlCheck?.(nextUrl);
                    }}
                    onBlur={() => onBlurUrlCheck?.(step.url)}
                    placeholder="https://"
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                  />
                  <UrlHealthBadge
                    entry={getUrlEntry?.(step.url) ?? null}
                    strings={strings}
                  />
                </label>
                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.archive_url")}
                  <input
                    type="url"
                    value={step.archive_url}
                    onChange={(e) =>
                      onUpdateStep(sIdx, { archive_url: e.target.value })
                    }
                    placeholder="https://"
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.platform")}
                  <select
                    value={step.platform}
                    onChange={(e) => onUpdateStep(sIdx, { platform: e.target.value })}
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                  >
                    {sortedPlatforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {getPlatformDisplayName(p.id, config.platforms, strings)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.account")}
                  <input
                    type="text"
                    value={step.account}
                    onChange={(e) => onUpdateStep(sIdx, { account: e.target.value })}
                    placeholder="@handle"
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                  />
                </label>

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.published")}
                  <input
                    type="date"
                    value={step.published}
                    onChange={(e) => onUpdateStep(sIdx, { published: e.target.value })}
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.date_precision")}
                  <select
                    value={step.date_precision}
                    onChange={(e) =>
                      onUpdateStep(sIdx, { date_precision: e.target.value })
                    }
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                  >
                    {config.taxonomy.date_precision.map((dp) => (
                      <option key={dp.id} value={dp.id}>
                        {t(strings, `date_precision.${dp.id}`, dp.id)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-ink">
                  {showTechnical
                    ? t(strings, "contribute.country")
                    : t(strings, "contribute.human_country")}
                  <select
                    value={step.country}
                    onChange={(e) =>
                      onUpdateStep(sIdx, { country: e.target.value })
                    }
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                  >
                    <option value="">
                      {t(strings, "contribute.country_unspecified")}
                    </option>
                    {countryOptions.map((item) => (
                      <option key={item.code} value={item.code}>
                        {showTechnical ? `${item.name} (${item.code})` : item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.country_meaning")}
                  <select
                    value={step.country_meaning}
                    disabled={!step.country.trim()}
                    onChange={(e) =>
                      onUpdateStep(sIdx, { country_meaning: e.target.value })
                    }
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink disabled:opacity-50"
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
                    onChange={(e) =>
                      onUpdateStep(sIdx, { availability: e.target.value })
                    }
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                  >
                    {config.taxonomy.availability_statuses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {t(strings, `availability.${a.id}`, a.id)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {showTechnical && (
                <ClipMediaFields
                  step={step}
                  strings={strings}
                  onUpdate={(patch) => onUpdateStep(sIdx, patch)}
                />
              )}

              <ClipDerivationEditor
                stepId={step.id}
                derivesFrom={step.derives_from}
                candidateParents={candidateParents}
                stepLabels={stepLabels}
                config={config}
                strings={strings}
                onChange={(next) => onUpdateStep(sIdx, { derives_from: next })}
              />

              <SourceListEditor
                idPrefix={step.id}
                sources={step.sources}
                config={config}
                strings={strings}
                getUrlEntry={getUrlEntry}
                onScheduleUrlCheck={onScheduleUrlCheck}
                onBlurUrlCheck={onBlurUrlCheck}
                onChange={(next) => onUpdateStep(sIdx, { sources: next })}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
};
