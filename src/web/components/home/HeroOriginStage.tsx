import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { IndexEntry } from "../../../core/export";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, RouteState } from "../../types";
import { wrapSlideIndex } from "../../utils/carousel";
import { resolveTrendCoverUrl } from "../../utils/coverArt";

interface HeroOriginStageProps {
  trends: IndexEntry[];
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

export const HeroOriginStage: React.FC<HeroOriginStageProps> = ({
  trends,
  lang,
  config,
  strings,
  onNavigate,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isPausedByHover, setIsPausedByHover] = useState(false);

  const featured = useMemo(() => trends.slice(0, 3), [trends]);
  const total = featured.length;
  const safeIdx = total > 0 ? selectedIdx % total : 0;
  const active = featured[safeIdx];
  const isRtl = lang === "ar";

  useEffect(() => {
    if (total <= 1 || !isAutoPlaying || isPausedByHover) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSelectedIdx((prev) => (prev + 1) % total);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [total, isAutoPlaying, isPausedByHover]);

  if (!active) return null;

  const title = pickLocalizedText(active.names, lang, config.default_locale);
  const pathCodes =
    active.country_path && active.country_path.length > 0
      ? active.country_path
      : active.countries;
  const originCountry = active.first_country
    ? getCountryName(active.first_country, lang)
    : "—";
  const activeHref = `/${lang}/trend/${active.id}/`;

  return (
    <div
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
      className="group relative flex min-h-[410px] w-full flex-col justify-end overflow-hidden rounded-2xl bg-stage text-white shadow-[0_18px_40px_-18px_rgba(17,19,24,0.38)] lg:h-full"
    >
      {/* Full-bleed sliding cover track */}
      <a
        href={activeHref}
        onClick={(e) => {
          e.preventDefault();
          onNavigate({ view: "trend", lang, trendId: active.id });
        }}
        aria-label={title}
        className="absolute inset-0 z-0 block focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lapis-bright"
      >
        <div className="h-full w-full overflow-hidden" dir="ltr">
          <div
            className="flex h-full transition-transform duration-500 ease-out will-change-transform"
            style={{ transform: `translate3d(-${safeIdx * 100}%, 0, 0)` }}
          >
            {featured.map((entry) => {
              const entryTitle = pickLocalizedText(
                entry.names,
                lang,
                config.default_locale
              );
              const coverUrl = resolveTrendCoverUrl(entry.id, entry.thumbnail_url);
              const failed = failedIds.has(entry.id);
              return (
                <div
                  key={entry.id}
                  className="h-full w-full shrink-0 overflow-hidden"
                >
                  {!failed ? (
                    <img
                      src={coverUrl}
                      alt={entryTitle}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedIds((prev) => {
                          const next = new Set(prev);
                          next.add(entry.id);
                          return next;
                        })
                      }
                      className={`h-full w-full object-cover transition-transform duration-500 ${
                        entry.id === "jerusalema-dance-challenge"
                          ? "scale-[1.09] group-hover:scale-[1.13]"
                          : "group-hover:scale-[1.04]"
                      }`}
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="h-full w-full bg-gradient-to-br from-stage via-stage-elevated to-lapis/40"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </a>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-black/85 via-black/30 to-black/25"
      />

      {/* Minimal top strip: quiet unboxed kicker + Play/Pause glass button */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-4"
      >
        <span className="font-mono-tabular text-xs font-medium text-white/90 drop-shadow">
          t₀ · {t(strings, "home.stage_label")}
        </span>

        {total > 1 && (
          <button
            type="button"
            onClick={() => setIsAutoPlaying((v) => !v)}
            aria-label={
              isAutoPlaying
                ? t(strings, "home.stage_pause")
                : t(strings, "home.stage_play")
            }
            aria-pressed={isAutoPlaying}
            className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-colors hover:bg-black/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis-bright"
          >
            {isAutoPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Hover-revealed circular glass navigation arrows */}
      {total > 1 && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          className="pointer-events-none absolute inset-x-3.5 top-[32%] z-20 flex -translate-y-1/2 items-center justify-between"
        >
          <button
            type="button"
            onClick={() => {
              setIsAutoPlaying(false);
              setSelectedIdx((prev) => wrapSlideIndex(prev, -1, total));
            }}
            aria-label={t(strings, "home.stage_prev")}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsAutoPlaying(false);
              setSelectedIdx((prev) => wrapSlideIndex(prev, 1, total));
            }}
            aria-label={t(strings, "home.stage_next")}
            className="pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-md transition-all duration-200 hover:bg-black/60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-lapis-bright md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bottom Frosted Glass Panel */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="pointer-events-none relative z-10 border-t border-white/15 bg-black/45 px-5 pb-5 pt-3.5 backdrop-blur-md"
      >
        {total > 1 && (
          <div
            className="pointer-events-auto mb-3 grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
          >
            {featured.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  setSelectedIdx(idx);
                }}
                aria-label={pickLocalizedText(
                  entry.names,
                  lang,
                  config.default_locale
                )}
                aria-pressed={idx === safeIdx}
                className="group/seg cursor-pointer py-1 focus:outline-none"
              >
                <span
                  className={`block h-[2px] w-full rounded-full transition-colors ${
                    idx === safeIdx
                      ? "bg-white"
                      : "bg-white/30 group-hover/seg:bg-white/65"
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        <p className="font-mono-tabular text-[11px] text-white/75">
          <span dir="ltr">{active.first_date ?? "—"}</span> · {originCountry}
        </p>

        <h2 className="mt-1 font-display text-2xl font-semibold leading-tight text-white">
          <a
            href={activeHref}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "trend", lang, trendId: active.id });
            }}
            className="pointer-events-auto transition-colors hover:text-blue-200 focus:outline-none focus-visible:underline"
          >
            {title}
          </a>
        </h2>

        <div className="mt-3" dir="ltr">
          <svg
            viewBox="0 0 360 44"
            className="h-10 w-full"
            role="img"
            aria-label={`${title}: ${pathCodes.join(" -> ")}`}
          >
            <line
              x1="24"
              y1="14"
              x2="336"
              y2="14"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.5"
            />
            {pathCodes.slice(0, 5).map((code, idx, arr) => {
              const stepSpan = arr.length > 1 ? 312 / (arr.length - 1) : 0;
              const cx = arr.length === 1 ? 180 : 24 + idx * stepSpan;
              const isOrigin = idx === 0;
              return (
                <g key={`${active.id}-${code}`}>
                  {idx > 0 && (
                    <line
                      x1={24 + (idx - 1) * stepSpan}
                      y1="14"
                      x2={cx}
                      y2="14"
                      stroke="rgba(147,197,253,0.85)"
                      strokeWidth="1.5"
                      className="animate-trace-draw"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={14}
                    r={isOrigin ? 5 : 3.5}
                    fill={
                      isOrigin
                        ? "#93c5fd"
                        : active.has_conflict && idx === arr.length - 1
                          ? "#fb923c"
                          : "#ffffff"
                    }
                  />
                  <text
                    x={cx}
                    y={36}
                    textAnchor="middle"
                    fill="rgba(255,255,255,0.78)"
                    className="font-mono-tabular text-[10px]"
                  >
                    {isOrigin ? `t₀ ${code}` : code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/15 pt-2.5 text-xs">
          <span className="font-mono-tabular text-white/75">
            {active.steps_count} {t(strings, "home.steps_count")} ·{" "}
            {active.countries_count} {t(strings, "home.countries_count")}
          </span>
          <a
            href={activeHref}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "trend", lang, trendId: active.id });
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 font-semibold text-blue-200 transition-colors hover:text-white"
          >
            <span>{t(strings, "home.open_dossier")}</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 rtl:rotate-180"
              aria-hidden="true"
            />
          </a>
        </div>
      </div>
    </div>
  );
};
