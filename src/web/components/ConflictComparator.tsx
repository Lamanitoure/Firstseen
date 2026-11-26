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
      className="border border-ochre/40 bg-stone-warm/60 p-6 sm:p-8"
    >
      <div className="max-w-3xl">
        <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-ochre">
          {t(strings, "conflict.title")}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink">
          {t(strings, "conflict.text")}
        </p>
      </div>

      <div className="mt-6 grid gap-6 border-t border-hairline pt-6 md:grid-cols-2">
        {/* Left Column: Earliest Documented Trace */}
        <div className="border border-hairline bg-paper p-5">
          <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-forest">
            {t(strings, "conflict.earliest_label")}
          </p>
          {earliest ? (
            <div className="mt-3 space-y-2 text-sm">
              <p className="font-display text-lg font-semibold text-ink">
                {pickLocalizedText(earliest.title, lang, config.default_locale)}
              </p>
              <p className="font-mono-tabular text-xs text-ink-muted">
                {earliest.published} · {earliest.account}
                {earliest.country
                  ? ` · ${getCountryName(earliest.country, lang)}`
                  : ""}
              </p>
              <p className="text-xs text-ink-muted">
                {t(strings, `certainty.${earliest.certainty}`, earliest.certainty)}
              </p>
              <div className="pt-2">
                {earliest.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mr-3 inline-flex items-center gap-1 text-xs font-medium text-lapis underline underline-offset-4"
                  >
                    <span>{src.title || t(strings, "story.source")}</span>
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
              <div key={claim.id} className="border border-hairline bg-paper p-5">
                <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-ochre">
                  {t(strings, "conflict.claim_by")}: {creatorName}
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-ink">
                  {claimText}
                </p>

                <div className="mt-3 space-y-1 text-xs text-ink-muted">
                  {claim.contradicted_by.length > 0 && (
                    <p className="font-mono-tabular">
                      {t(strings, "conflict.contradicted_by")}:{" "}
                      {claim.contradicted_by.join(", ")}
                    </p>
                  )}
                  {conflictMeta?.structural_conflict && (
                    <p>{t(strings, "conflict.structural")}</p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-3">
                  {claim.sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-lapis underline underline-offset-4"
                    >
                      <span>{src.title || t(strings, "story.source")}</span>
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
