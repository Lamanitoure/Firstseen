import React from "react";
import { ExternalLink } from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../core/iso";
import { t } from "../i18n";
import type { AppConfig, ExportedTrendPayload } from "../types";

interface ConflictComparatorProps {
  trend: ExportedTrendPayload;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
}

export const ConflictComparator: React.FC<ConflictComparatorProps> = ({
  trend,
  lang,
  config,
  strings,
}) => {
  if (trend.claims.length === 0 && trend.conflicts.length === 0) {
    return null;
  }

  const earliest = trend.first_seen
    ? trend.journey.find((j) => j.id === trend.first_seen?.id)
    : undefined;

  return (
    <section
      aria-labelledby="conflict-heading"
      className="fs-surface border-ochre-ink/40 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-4">
        <h2
          id="conflict-heading"
          className="font-mono-tabular text-xs font-semibold text-ochre-ink"
        >
          t₀ · {t(strings, "conflict.title")}
        </h2>
        <p className="max-w-2xl text-xs text-ink-muted">
          {t(strings, "conflict.text")}
        </p>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {/* Left Column: Earliest Documented Trace (t0) */}
        <div className="fs-control border-lapis-ink/35 bg-paper p-4">
          <p className="font-mono-tabular text-xs font-semibold text-lapis-ink">
            t₀ · {t(strings, "conflict.earliest_label")}
          </p>
          {earliest ? (
            <div className="mt-2.5 space-y-2 text-sm">
              <p className="font-display text-lg font-semibold text-ink">
                {pickLocalizedText(earliest.title, lang, config.default_locale)}
              </p>
              <p className="font-mono-tabular text-xs text-ink-muted">
                {earliest.published} · {earliest.account}
                {earliest.country
                  ? ` · ${getCountryName(earliest.country, lang)}`
                  : ""}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="font-mono-tabular text-xs font-medium text-forest-ink">
                  {t(strings, `certainty.${earliest.certainty}`, earliest.certainty)}
                </span>
                {earliest.sources.slice(0, 2).map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-lapis-ink underline underline-offset-4"
                  >
                    <span>{src.publisher || t(strings, "story.source")}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Column: Competing Origin Claims */}
        <div className="space-y-4">
          {trend.claims.map((claim) => {
            const creatorName =
              trend.creators.find((c) => c.id === claim.by)?.display ?? claim.by;
            const conflictMeta = trend.conflicts.find((c) => c.id === claim.id);
            const claimText = pickLocalizedText(
              claim.text,
              lang,
              config.default_locale
            );

            return (
              <div key={claim.id} className="fs-control border-ochre-ink/30 bg-paper p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono-tabular text-xs font-semibold text-ochre-ink">
                    {t(strings, "conflict.claim_by")}: {creatorName}
                  </p>
                  {conflictMeta?.structural_conflict && (
                    <span className="font-mono-tabular text-[11px] text-ink-muted">
                      {t(strings, "conflict.structural")}
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink">
                  {claimText}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  {claim.contradicted_by.length > 0 && (
                    <span className="font-mono-tabular text-ink-muted">
                      {t(strings, "conflict.contradicted_by")}:{" "}
                      {claim.contradicted_by.map((id) => id.toUpperCase()).join(", ")}
                    </span>
                  )}
                  {claim.sources.slice(0, 2).map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-lapis-ink underline underline-offset-4"
                    >
                      <span>{src.publisher || t(strings, "story.source")}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
