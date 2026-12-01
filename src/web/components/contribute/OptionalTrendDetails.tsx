import React from "react";
import { formatMotifLabel } from "../../../core/motifs";
import { t } from "../../i18n";
import { parseMotifsCsv, toggleMotifInCsv } from "./draftMotifs";
import type { ArchiveMotifSuggestion } from "./draftTypes";

interface OptionalTrendDetailsProps {
  strings: Record<string, string>;
  archiveMotifs: ArchiveMotifSuggestion[];
  aliasesRaw: string;
  motifsRaw: string;
  showTechnical: boolean;
  onChangeAliases: (value: string) => void;
  onChangeMotifs: (value: string) => void;
}

export const OptionalTrendDetails: React.FC<OptionalTrendDetailsProps> = ({
  strings,
  archiveMotifs,
  aliasesRaw,
  motifsRaw,
  showTechnical,
  onChangeAliases,
  onChangeMotifs,
}) => (
  <details className="border-t border-hairline pt-4">
    <summary className="cursor-pointer text-sm font-medium text-lapis-ink marker:text-ink-muted">
      {t(strings, "contribute.optional_details")}
    </summary>
    <div className="mt-4 space-y-5">
      <p className="text-xs leading-relaxed text-ink-muted">
        {t(strings, "contribute.optional_details_help")}
      </p>

      <label className="block text-xs font-medium text-ink">
        {t(strings, "contribute.aliases")}
        <span className="mt-1 block font-normal leading-relaxed text-ink-muted">
          {t(strings, "contribute.aliases_help")}
        </span>
        <input
          type="text"
          value={aliasesRaw}
          onChange={(event) => onChangeAliases(event.target.value)}
          className="fs-control mt-1.5 w-full bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      {showTechnical && (
        <label className="block text-xs font-medium text-ink">
          {t(strings, "contribute.motifs")}
          <input
            type="text"
            value={motifsRaw}
            onChange={(event) => onChangeMotifs(event.target.value)}
            placeholder="sound:motif-id"
            className="fs-control mt-1.5 w-full bg-paper px-3 py-2 font-mono-tabular text-sm text-ink"
          />
        </label>
      )}

      {archiveMotifs.length > 0 && (
        <div className="space-y-2">
          <div>
            <p className="text-xs font-medium text-ink">
              {t(strings, "contribute.motifs_optional")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              {t(strings, "contribute.motifs_optional_help")}
            </p>
          </div>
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
    </div>
  </details>
);
