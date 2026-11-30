import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { IndexEntry } from "../../../core/export";
import { getCountryName, pickLocalizedText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, RouteState } from "../../types";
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
  const [imgFailed, setImgFailed] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isPausedByHover, setIsPausedByHover] = useState(false);

  const featured = useMemo(() => trends.slice(0, 3), [trends]);
  const safeIdx = featured.length > 0 ? selectedIdx % featured.length : 0;
  const active = featured[safeIdx];

  useEffect(() => {
    if (featured.length <= 1 || !isAutoPlaying || isPausedByHover) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSelectedIdx((prev) => (prev + 1) % featured.length);
      setImgFailed(false);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [featured.length, isAutoPlaying, isPausedByHover]);

  if (!active) return null;

  const title = pickLocalizedText(active.names, lang, config.default_locale);
  const coverUrl = resolveTrendCoverUrl(active.id, active.thumbnail_url);
  const pathCodes =
    active.country_path && active.country_path.length > 0
      ? active.country_path
      : active.countries;
  const originCountry = active.first_country
    ? getCountryName(active.first_country, lang)
    : "—";

  const stepTo = (nextIdx: number) => {
    setSelectedIdx((nextIdx + featured.length) % featured.length);
    setImgFailed(false);
  };

  return (
    <div
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
      className="flex h-full flex-col justify-between border border-stage-border bg-stage p-5 text-stage-ink"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stage-border pb-3">
          <span className="font-mono-tabular text-xs font-medium text-lapis-bright">
            t₀ · {t(strings, "home.stage_label")}
          </span>

          {featured.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsAutoPlaying((v) => !v)}
                aria-label={
                  isAutoPlaying
                    ? t(strings, "home.stage_pause")
                    : t(strings, "home.stage_play")
                }
                aria-pressed={isAutoPlaying}
                className="cursor-pointer p-1 text-stage-muted transition-colors hover:text-stage-ink"
              >
                {isAutoPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  stepTo(safeIdx - 1);
                }}
                aria-label={t(strings, "home.stage_prev")}
                className="cursor-pointer p-1 text-stage-muted transition-colors hover:text-stage-ink"
              >
                <ChevronLeft
                  className="h-3.5 w-3.5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </button>

              {featured.map((entry, idx) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setIsAutoPlaying(false);
                    stepTo(idx);
                  }}
                  aria-pressed={idx === safeIdx}
                  className={`cursor-pointer px-2 py-1 font-mono-tabular text-[11px] transition-colors duration-150 ${
                    idx === safeIdx
                      ? "bg-lapis font-semibold text-white"
                      : "text-stage-muted hover:text-stage-ink"
                  }`}
                >
                  0{idx + 1}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  stepTo(safeIdx + 1);
                }}
                aria-label={t(strings, "home.stage_next")}
                className="cursor-pointer p-1 text-stage-muted transition-colors hover:text-stage-ink"
              >
                <ChevronRight
                  className="h-3.5 w-3.5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </button>
            </div>
          )}
        </div>

        {/* Keyed Transition Stage for Featured Cover + t0 Origin Trace */}
        <div key={active.id} className="animate-stage-enter">
          <a
            href={`/${lang}/trend/${active.id}/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "trend", lang, trendId: active.id });
            }}
            className="group relative mt-4 block aspect-16/9 w-full overflow-hidden border border-stage-border bg-stage-elevated focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis-bright"
          >
            {!imgFailed && (
              <img
                src={coverUrl}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={`h-full w-full object-cover transition-transform duration-500 ${
                  active.id === "jerusalema-dance-challenge"
                    ? "scale-[1.09] group-hover:scale-[1.13]"
                    : "group-hover:scale-[1.04]"
                }`}
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stage/95 via-stage/35 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="font-mono-tabular text-[11px] text-stage-muted">
                {active.first_date ?? "—"} · {originCountry}
              </p>
              <p className="mt-1 font-display text-xl font-semibold text-stage-ink transition-colors group-hover:text-lapis-bright">
                {title}
              </p>
            </div>
          </a>

          <div
            className="mt-4 border border-stage-border bg-stage-elevated p-3.5"
            dir="ltr"
          >
            <svg
              viewBox="0 0 360 58"
              className="h-14 w-full"
              role="img"
              aria-label={`${title}: ${pathCodes.join(" -> ")}`}
            >
              <line
                x1="28"
                y1="22"
                x2="332"
                y2="22"
                stroke="var(--color-stage-border)"
                strokeWidth="2"
              />
              {pathCodes.slice(0, 5).map((code, idx, arr) => {
                const stepSpan = arr.length > 1 ? 304 / (arr.length - 1) : 0;
                const cx = arr.length === 1 ? 180 : 28 + idx * stepSpan;
                const isOrigin = idx === 0;
                return (
                  <g key={`${active.id}-${code}`}>
                    {idx > 0 && (
                      <line
                        x1={28 + (idx - 1) * stepSpan}
                        y1="22"
                        x2={cx}
                        y2="22"
                        stroke="var(--color-lapis-bright)"
                        strokeWidth="2"
                        className="animate-trace-draw"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={22}
                      r={isOrigin ? 6 : 4.5}
                      fill={
                        isOrigin
                          ? "var(--color-lapis-bright)"
                          : active.has_conflict && idx === arr.length - 1
                            ? "var(--color-ochre-bright)"
                            : "var(--color-stage-ink)"
                      }
                    />
                    <text
                      x={cx}
                      y={46}
                      textAnchor="middle"
                      fill="var(--color-stage-muted)"
                      className="font-mono-tabular text-[10px]"
                    >
                      {isOrigin ? `t₀ ${code}` : code}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-stage-border pt-3.5 text-xs">
        <span className="font-mono-tabular text-stage-muted">
          {active.steps_count} {t(strings, "home.steps_count")} ·{" "}
          {active.countries_count} {t(strings, "home.countries_count")}
        </span>
        <a
          href={`/${lang}/trend/${active.id}/`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ view: "trend", lang, trendId: active.id });
          }}
          className="group inline-flex items-center gap-1.5 font-semibold text-lapis-bright transition-colors hover:text-stage-ink"
        >
          <span>{t(strings, "home.open_dossier")}</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 rtl:rotate-180"
            aria-hidden="true"
          />
        </a>
      </div>
    </div>
  );
};
