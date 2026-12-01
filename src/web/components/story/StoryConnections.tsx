import React from "react";
import { ArrowRight } from "lucide-react";
import { getCountryName } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload, RouteState } from "../../types";
import { resolveTrendCoverUrl } from "../../utils/coverArt";
import { getPlatformDisplayName } from "../../utils/platformMeta";
import type { StoryPresetKey } from "../CypherExplorer";

interface StoryConnectionsProps {
  trend: ExportedTrendPayload;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  trendTitleById: Map<string, string>;
  trendThumbById?: Map<string, string | null>;
  onSelectRule: (rule: StoryPresetKey) => void;
  onNavigate: (next: RouteState) => void;
}

export const StoryConnections: React.FC<StoryConnectionsProps> = ({
  trend,
  lang,
  config,
  strings,
  trendTitleById,
  trendThumbById,
  onSelectRule,
  onNavigate,
}) => {
  const recurringCreators = trend.recurring_creators ?? [];
  if (
    trend.bridges.length === 0 &&
    trend.related.length === 0 &&
    recurringCreators.length === 0
  ) {
    return null;
  }

  return (
    <section className="mt-12 space-y-6 border-t border-hairline/80 pt-8">
      {recurringCreators.length > 0 && (
        <div className="fs-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono-tabular text-[11px] text-lapis-ink">
                Relate openCypher
              </p>
              <h3 className="mt-0.5 font-display text-lg font-semibold text-ink">
                {t(strings, "story.recurring_creators")}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectRule("recurring_creators")}
              className="cursor-pointer font-mono-tabular text-xs text-lapis-ink underline-offset-4 hover:underline"
            >
              openCypher
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {recurringCreators.map((rc) => (
              <div
                key={rc.creator_uid}
                className="fs-control bg-paper p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-ink">
                    {rc.display}
                  </p>
                  {rc.global_ref && (
                    <span className="font-mono-tabular text-[11px] text-ink-muted">
                      {rc.global_ref}
                    </span>
                  )}
                </div>

                {rc.trend_accounts.length > 0 && (
                  <p className="mt-1 font-mono-tabular text-[11px] text-ink-muted">
                    {rc.trend_accounts.join(" · ")}
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-hairline pt-2 text-[11px]">
                  <span className="text-ink-muted">
                    {t(strings, "story.recurring_also_in")}:
                  </span>
                  {rc.other_trends.map((tid) => (
                    <a
                      key={tid}
                      href={`/${lang}/trend/${tid}/`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ view: "trend", lang, trendId: tid });
                      }}
                      className="inline-flex items-center gap-1 font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
                    >
                      <span>{trendTitleById.get(tid) ?? tid}</span>
                      <ArrowRight
                        className="h-3 w-3 rtl:rotate-180"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(trend.bridges.length > 0 || trend.related.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-12">
          {trend.bridges.length > 0 && (
            <div className="fs-surface p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-ink">
                  {t(strings, "story.bridges")}
                </h3>
                <button
                  type="button"
                  onClick={() => onSelectRule("platform_bridges")}
                  className="cursor-pointer font-mono-tabular text-xs text-lapis-ink underline-offset-4 hover:underline"
                >
                  openCypher
                </button>
              </div>

              <div className="mt-4 space-y-2.5">
                {trend.bridges.map((b) => (
                  <div
                    key={`${b.from_id}-${b.to_id}`}
                    className="fs-control flex items-center justify-between gap-3 bg-paper px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-mono-tabular font-semibold text-ink">
                        <span>{b.from_country ?? b.from_id.toUpperCase()}</span>
                        <ArrowRight
                          className="h-3 w-3 text-lapis-ink rtl:rotate-180"
                          aria-hidden="true"
                        />
                        <span>{b.to_country ?? b.to_id.toUpperCase()}</span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-muted">
                        <span>{b.from_country ? getCountryName(b.from_country, lang) : "—"}</span>
                        <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{b.to_country ? getCountryName(b.to_country, lang) : "—"}</span>
                      </p>
                    </div>

                    <div className="shrink-0 text-end font-mono-tabular text-[11px] text-ink-muted">
                      <p className="flex items-center justify-end gap-1 text-ink">
                        <span>{getPlatformDisplayName(b.from_platform, config.platforms, strings)}</span>
                        <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{getPlatformDisplayName(b.to_platform, config.platforms, strings)}</span>
                      </p>
                      <p dir="ltr">{b.published}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {trend.related.length > 0 && (
            <div className="fs-surface p-5 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-ink">
                  {t(strings, "story.related")}
                </h3>
                <button
                  type="button"
                  onClick={() => onSelectRule("related_trends")}
                  className="cursor-pointer font-mono-tabular text-xs text-lapis-ink underline-offset-4 hover:underline"
                >
                  openCypher
                </button>
              </div>

              <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                {trend.related.map((rel) => {
                  const relTitle = trendTitleById.get(rel.trend_id) ?? rel.trend_id;
                  const coverSrc = resolveTrendCoverUrl(
                    rel.trend_id,
                    trendThumbById?.get(rel.trend_id) ?? null
                  );
                  const reasonText = rel.reasons
                    .map((r) => t(strings, `related.reason_${r.kind}`, r.kind))
                    .join(" · ");

                  return (
                    <a
                      key={rel.trend_id}
                      href={`/${lang}/trend/${rel.trend_id}/`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({
                          view: "trend",
                          lang,
                          trendId: rel.trend_id,
                        });
                      }}
                      className="group relative flex aspect-[16/10] flex-col justify-end overflow-hidden rounded-xl bg-stage text-white transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <img
                        src={coverSrc}
                        alt={relTitle}
                        loading="lazy"
                        className={`absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                          rel.trend_id === "jerusalema-dance-challenge"
                            ? "scale-110"
                            : ""
                        }`}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                      />
                      <div className="relative z-10 border-t border-white/15 bg-black/40 p-3 backdrop-blur-md">
                        <p className="line-clamp-1 font-display text-sm font-semibold text-white transition-colors group-hover:text-blue-200">
                          {relTitle}
                        </p>
                        <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-white/75">
                          {reasonText}
                        </p>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
