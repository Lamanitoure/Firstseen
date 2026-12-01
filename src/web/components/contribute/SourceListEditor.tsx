import React, { useState } from "react";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { t } from "../../i18n";
import type { AppConfig } from "../../types";
import { createEmptySource } from "./draftFactories";
import type { SourceDraft } from "./draftTypes";
import { UrlHealthBadge } from "./UrlHealthBadge";
import type { UrlCheckEntry } from "./useUrlChecker";

interface SourceListEditorProps {
  idPrefix: string;
  sources: SourceDraft[];
  config: AppConfig;
  strings: Record<string, string>;
  getUrlEntry?: (url: string) => UrlCheckEntry | null;
  onScheduleUrlCheck?: (url: string) => void;
  onBlurUrlCheck?: (url: string) => void;
  onChange: (next: SourceDraft[]) => void;
}

export const SourceListEditor: React.FC<SourceListEditorProps> = ({
  idPrefix,
  sources,
  config,
  strings,
  getUrlEntry,
  onScheduleUrlCheck,
  onBlurUrlCheck,
  onChange,
}) => {
  const [expandedMap, setExpandedMap] = useState<Record<number, boolean>>({});

  const updateAt = (index: number, patch: Partial<SourceDraft>) => {
    onChange(sources.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const toggleDetails = (index: number) => {
    setExpandedMap((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  return (
    <div className="space-y-3 border-t border-hairline pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {sources.length > 0 && (
          <span className="text-xs font-semibold text-ink">
            {t(strings, "contribute.sources")}
          </span>
        )}
        <button
          type="button"
          onClick={() => onChange([...sources, createEmptySource(config)])}
          className="inline-flex cursor-pointer items-center gap-1 border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:border-ink"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>{t(strings, "contribute.add_source")}</span>
        </button>
      </div>

      {sources.map((src, srcIdx) => {
        const isOpen = Boolean(expandedMap[srcIdx]);
        return (
          <div
            key={`${idPrefix}-src-${srcIdx}`}
            className="space-y-2.5 border border-hairline bg-surface p-3"
          >
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.source_url")}
              <input
                type="url"
                value={src.url}
                onChange={(e) => {
                  const nextUrl = e.target.value;
                  updateAt(srcIdx, { url: nextUrl });
                  onScheduleUrlCheck?.(nextUrl);
                }}
                onBlur={() => onBlurUrlCheck?.(src.url)}
                placeholder="https://"
                className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 font-mono-tabular text-xs text-ink"
              />
              <UrlHealthBadge
                entry={getUrlEntry?.(src.url) ?? null}
                strings={strings}
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleDetails(srcIdx)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-lapis-ink hover:underline"
              >
                {isOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{t(strings, "contribute.source_details_toggle")}</span>
              </button>

              {sources.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange(sources.filter((_, i) => i !== srcIdx))}
                  aria-label={`${t(strings, "contribute.remove")} ${idPrefix} source ${srcIdx + 1}`}
                  className="cursor-pointer text-xs text-ochre-ink hover:underline"
                >
                  {t(strings, "contribute.remove")}
                </button>
              )}
            </div>

            {isOpen && (
              <div className="grid gap-2 border-t border-hairline pt-2.5 sm:grid-cols-2">
                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.source_title")}
                  <input
                    type="text"
                    value={src.title}
                    onChange={(e) => updateAt(srcIdx, { title: e.target.value })}
                    className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ink"
                  />
                </label>

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.source_publisher")}
                  <input
                    type="text"
                    value={src.publisher}
                    onChange={(e) =>
                      updateAt(srcIdx, { publisher: e.target.value })
                    }
                    className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ink"
                  />
                </label>

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.source_kind")}
                  <select
                    value={src.kind}
                    onChange={(e) => updateAt(srcIdx, { kind: e.target.value })}
                    className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ink"
                  >
                    {config.taxonomy.source_kinds.map((sk) => (
                      <option key={sk.id} value={sk.id}>
                        {t(strings, `source_kind.${sk.id}`, sk.id)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-ink">
                  {t(strings, "contribute.source_retrieved")}
                  <input
                    type="text"
                    value={src.retrieved}
                    onChange={(e) =>
                      updateAt(srcIdx, { retrieved: e.target.value })
                    }
                    className="mt-1 w-full border border-hairline bg-paper px-2.5 py-1.5 font-mono-tabular text-xs text-ink"
                  />
                </label>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
