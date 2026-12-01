import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { getLanguageName } from "../../../core/iso";
import { formatMotifLabel } from "../../../core/motifs";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import {
  parseMotifsCsv,
  toggleMotifInCsv,
  type ArchiveMotifSuggestion,
  type CreatorDraft,
} from "./contributeDraft";

interface StepIdentityCreatorsProps {
  lang: string;
  contributionLocale: string;
  supportedContributionLocales: string[];
  config: AppConfig;
  strings: Record<string, string>;
  archiveMotifs: ArchiveMotifSuggestion[];
  showTechnical: boolean;
  isExistingTrend: boolean;
  trendId: string;
  kind: string;
  names: Record<string, string>;
  aliasesRaw: string;
  motifsRaw: string;
  summaries: Record<string, string>;
  creators: CreatorDraft[];
  onChangeTrendId: (v: string) => void;
  onChangeContributionLocale: (v: string) => void;
  onChangeKind: (v: string) => void;
  onChangeNames: (v: Record<string, string>) => void;
  onChangeAliases: (v: string) => void;
  onChangeMotifs: (v: string) => void;
  onChangeSummaries: (v: Record<string, string>) => void;
  onAddCreator: () => void;
  onUpdateCreator: (index: number, patch: Partial<CreatorDraft>) => void;
  onRemoveCreator: (index: number) => void;
}

export const StepIdentityCreators: React.FC<StepIdentityCreatorsProps> = ({
  lang,
  contributionLocale,
  supportedContributionLocales,
  config,
  strings,
  archiveMotifs,
  showTechnical,
  isExistingTrend,
  trendId,
  kind,
  names,
  aliasesRaw,
  motifsRaw,
  summaries,
  creators,
  onChangeTrendId,
  onChangeContributionLocale,
  onChangeKind,
  onChangeNames,
  onChangeAliases,
  onChangeMotifs,
  onChangeSummaries,
  onAddCreator,
  onUpdateCreator,
  onRemoveCreator,
}) => {
  return (
    <div className="space-y-10">
      <section className="space-y-5">
        <div className="border-b border-hairline pb-3">
          <h2 className="font-display text-xl font-semibold text-ink">
            {t(strings, "contribute.section_trend")}
          </h2>
        </div>

        <label className="block max-w-sm text-xs font-medium text-ink">
          {t(strings, "contribute.content_locale")}
          <select
            value={contributionLocale}
            onChange={(e) => onChangeContributionLocale(e.target.value)}
            className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
          >
            {supportedContributionLocales.map((code) => (
              <option key={code} value={code}>
                {getLanguageName(code, lang)}
              </option>
            ))}
          </select>
        </label>

        <div className={`grid gap-4 ${showTechnical ? "sm:grid-cols-2" : ""}`}>
          {showTechnical && (
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.trend_id")}
              <input
                type="text"
                value={trendId}
                disabled={isExistingTrend}
                onChange={(e) => onChangeTrendId(e.target.value)}
                className="fs-control mt-1.5 w-full bg-paper px-3 py-2 font-mono-tabular text-sm text-ink disabled:opacity-60"
              />
            </label>
          )}

          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.kind")}
            <select
              value={kind}
              onChange={(e) => onChangeKind(e.target.value)}
              className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
            >
              {config.taxonomy.kinds.map((k) => (
                <option key={k.id} value={k.id}>
                  {t(strings, `kind.${k.id}`, k.id)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-xs font-medium text-ink">
          {t(strings, "contribute.trend_name")} — {getLanguageName(contributionLocale, lang)}
          <input
            type="text"
            value={names[contributionLocale] ?? ""}
            onChange={(e) =>
              onChangeNames({ ...names, [contributionLocale]: e.target.value })
            }
            className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>

        <div className={`grid gap-4 ${showTechnical ? "sm:grid-cols-2" : ""}`}>
          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.aliases")}
            <input
              type="text"
              value={aliasesRaw}
              onChange={(e) => onChangeAliases(e.target.value)}
              className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
            />
          </label>

          {showTechnical && (
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.motifs")}
              <input
                type="text"
                value={motifsRaw}
                onChange={(e) => onChangeMotifs(e.target.value)}
                placeholder="sound:motif-id"
                className="fs-control mt-1.5 w-full bg-paper px-3 py-2 font-mono-tabular text-sm text-ink"
              />
            </label>
          )}
        </div>

        {archiveMotifs.length > 0 && (
          <div className="space-y-2 border-t border-hairline pt-3">
            <p className="text-xs font-medium text-ink-muted">
              {t(strings, "contribute.motifs_suggestions")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {archiveMotifs.map((item) => {
                const active = parseMotifsCsv(motifsRaw).includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    title={showTechnical ? item.id : undefined}
                    onClick={() => onChangeMotifs(toggleMotifInCsv(motifsRaw, item.id))}
                    className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors ${
                      active
                        ? "border-lapis bg-lapis font-semibold text-white"
                        : "border-hairline bg-paper text-ink hover:border-lapis"
                    }`}
                  >
                    <span className="truncate">{formatMotifLabel(item.id, strings)}</span>
                    <span className={active ? "text-white/80" : "text-ink-muted"}>
                      ({item.count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <label className="block text-xs font-medium text-ink">
          {t(strings, "contribute.summary")} — {getLanguageName(contributionLocale, lang)}
          <textarea
            rows={2}
            value={summaries[contributionLocale] ?? ""}
            onChange={(e) =>
              onChangeSummaries({ ...summaries, [contributionLocale]: e.target.value })
            }
            className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>
      </section>

      <section className="space-y-4 border-t border-hairline pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <h2 className="font-display text-xl font-semibold text-ink">
            {t(strings, "contribute.section_creators")}
          </h2>
          <button
            type="button"
            onClick={onAddCreator}
            className="fs-button-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "contribute.add_creator")}</span>
          </button>
        </div>

        <div className="space-y-4">
          {creators.map((creator, idx) => (
            <div
              key={`creator-row-${idx}`}
              className="space-y-3 border-s-2 border-hairline bg-paper px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-lapis-ink">
                  {showTechnical
                    ? creator.id || `p${idx + 1}`
                    : `${t(strings, "contribute.human_creator_label")} ${idx + 1}`}
                </span>
                {creators.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveCreator(idx)}
                    aria-label={`${t(strings, "contribute.remove")} ${creator.display || creator.id}`}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs text-ochre-ink hover:underline"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>{t(strings, "contribute.remove")}</span>
                  </button>
                )}
              </div>

              <div className={`grid gap-3 ${showTechnical ? "sm:grid-cols-2" : ""}`}>
                {showTechnical && (
                  <label className="block text-xs font-medium text-ink">
                    {t(strings, "contribute.creator_id")}
                    <input
                      type="text"
                      value={creator.id}
                      onChange={(e) => onUpdateCreator(idx, { id: e.target.value })}
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                    />
                  </label>
                )}
                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.creator_name")}
                  <input
                    type="text"
                    value={creator.display}
                    onChange={(e) => onUpdateCreator(idx, { display: e.target.value })}
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                  />
                </label>
              </div>

              <div className={`grid gap-3 ${showTechnical ? "sm:grid-cols-2" : ""}`}>
                {showTechnical && (
                  <label className="block text-xs font-medium text-ink">
                    {t(strings, "contribute.creator_ref")}
                    <input
                      type="text"
                      value={creator.ref}
                      onChange={(e) => onUpdateCreator(idx, { ref: e.target.value })}
                      placeholder="creator:handle"
                      className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                    />
                  </label>
                )}
                <label className="block text-xs font-medium text-ink">
                  {showTechnical
                    ? t(strings, "contribute.identity_source")
                    : t(strings, "contribute.human_identity_source")}
                  <input
                    type="url"
                    value={creator.identity_source}
                    onChange={(e) =>
                      onUpdateCreator(idx, { identity_source: e.target.value })
                    }
                    placeholder="https://"
                    className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
