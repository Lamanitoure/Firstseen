import React, { useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import { getLocalizedCountryOptions } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import {
  getPlatformDisplayName,
  resolvePlatformForUrlInput,
  sortPlatformsForContribution,
} from "../../utils/platformMeta";
import { ArchiveDetailsDrawer } from "./ArchiveDetailsDrawer";
import { clearStaleAutoThumbnail } from "./draftMediaPreview";
import type { ContentDraft, CreatorDraft } from "./draftTypes";
import { SourceListEditor } from "./SourceListEditor";
import { StepVisualPreview } from "./StepVisualPreview";
import { UrlHealthBadge } from "./UrlHealthBadge";
import type { UrlCheckEntry } from "./useUrlChecker";

interface StepClipsDagProps {
  lang: string;
  contributionLocale: string;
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
  contributionLocale,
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
        (step.title[contributionLocale] ?? step.title[config.default_locale] ?? "").trim();
      const label = title
        ? `${t(strings, "contribute.human_step_prefix")} ${idx + 1} · ${title}`
        : `${t(strings, "contribute.human_step_prefix")} ${idx + 1}`;
      map.set(step.id, showTechnical ? `${label} (${step.id})` : label);
    });
    return map;
  }, [contents, contributionLocale, config.default_locale, strings, showTechnical]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">
            {showTechnical
              ? t(strings, "contribute.section_steps")
              : t(strings, "contribute.human_section_steps")}
          </h2>
          {!showTechnical && (
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {t(strings, "contribute.trace_intro")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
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

      <div className="space-y-8">
        {contents.map((step, sIdx) => {
          const candidateParents = stepIds.filter((id) => id !== step.id);
          const isFocusedNewTrace = focusedStepIndex === sIdx;
          return (
            <div
              key={`step-card-${step.id}-${sIdx}`}
              className={`space-y-4 border-s-2 bg-paper px-4 py-3 ${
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
                      : sIdx === 0
                        ? `${t(strings, "contribute.human_step_prefix")} 1 · ${t(strings, "contribute.human_first_step_suffix")}`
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
                    const prevEntry = getUrlEntry?.(step.url);
                    const prevAutoThumb =
                      prevEntry?.state === "done"
                        ? prevEntry.result.mediaPreview?.thumbnailUrl
                        : null;
                    const cleaned = clearStaleAutoThumbnail(step, prevAutoThumb);
                    onUpdateStep(sIdx, {
                      url: nextUrl,
                      platform: nextPlatform,
                      ...(cleaned !== step
                        ? {
                            mediaPlatformThumbnailUrl: cleaned.mediaPlatformThumbnailUrl,
                            mediaType: cleaned.mediaType,
                          }
                        : {}),
                    });
                    onScheduleUrlCheck?.(nextUrl);
                  }}
                  onBlur={() => onBlurUrlCheck?.(step.url)}
                  placeholder="https://"
                  className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                />
                <UrlHealthBadge entry={getUrlEntry?.(step.url) ?? null} strings={strings} />
              </label>

              <StepVisualPreview
                step={step}
                platforms={config.platforms}
                urlEntry={getUrlEntry?.(step.url) ?? null}
                strings={strings}
                onUpdateStep={(patch) => onUpdateStep(sIdx, patch)}
              />

              <div className="grid gap-3 sm:grid-cols-2">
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

              <label className="block text-xs font-medium text-ink">
                {t(strings, "contribute.step_title")}
                <input
                  type="text"
                  value={step.title[contributionLocale] ?? ""}
                  onChange={(e) =>
                    onUpdateStep(sIdx, {
                      title: { ...step.title, [contributionLocale]: e.target.value },
                    })
                  }
                  className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                />
              </label>

              <details className="border-t border-hairline pt-3">
                <summary className="cursor-pointer text-xs font-medium text-lapis-ink hover:underline">
                  {t(strings, "contribute.trace_optional_details")}
                </summary>
                <div className="mt-3 space-y-4">
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {t(strings, "contribute.trace_optional_details_help")}
                  </p>

                  <label className="block text-xs font-medium text-ink">
                    {t(strings, "contribute.step_description")}
                    <textarea
                      rows={2}
                      value={step.description[contributionLocale] ?? ""}
                      onChange={(e) =>
                        onUpdateStep(sIdx, {
                          description: {
                            ...step.description,
                            [contributionLocale]: e.target.value,
                          },
                        })
                      }
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                    />
                  </label>

                  <div className={`grid gap-3 ${showTechnical ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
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
                              ? c.display ? `${c.display} (${c.id})` : c.id
                              : c.display || `${t(strings, "contribute.human_creator_label")} ${cIdx + 1}`}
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
                          <option key={c.id} value={c.id}>{t(strings, `certainty.${c.id}`, c.id)}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-ink">
                      {showTechnical ? t(strings, "contribute.country") : t(strings, "contribute.human_country")}
                      <select
                        value={step.country}
                        onChange={(e) => onUpdateStep(sIdx, { country: e.target.value })}
                        className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                      >
                        <option value="">{t(strings, "contribute.country_unspecified")}</option>
                        {countryOptions.map((item) => (
                          <option key={item.code} value={item.code}>
                            {showTechnical ? `${item.name} (${item.code})` : item.name}
                          </option>
                        ))}
                      </select>
                    </label>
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
                  </div>

                  <ArchiveDetailsDrawer
                    step={step}
                    candidateParents={candidateParents}
                    stepLabels={stepLabels}
                    config={config}
                    strings={strings}
                    showTechnical={showTechnical}
                    onUpdateStep={(patch) => onUpdateStep(sIdx, patch)}
                  />

                  <details className="border-t border-hairline pt-3">
                    <summary className="cursor-pointer text-xs font-medium text-lapis-ink hover:underline">
                      {t(strings, "contribute.additional_sources")}
                    </summary>
                    <div className="mt-3 space-y-3">
                      <p className="text-xs leading-relaxed text-ink-muted">
                        {t(strings, "contribute.additional_sources_help")}
                      </p>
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
                  </details>
                </div>
              </details>
            </div>
          );
        })}
      </div>
    </section>
  );
};
