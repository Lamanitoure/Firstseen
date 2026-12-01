import React, { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { getCountryName } from "../../core/iso";
import { t } from "../i18n";
import type { ExportedTrendPayload } from "../types";
import { useTheme } from "../utils/themeContext";
import { getThemeTokens } from "../utils/themeTokens";
import { buildWorldProjection } from "../utils/worldGeo";

interface GeoDiffusionMapProps {
  trend: ExportedTrendPayload;
  lang: string;
  strings: Record<string, string>;
  activeCountry: string | null;
  focusedCountry?: string | null;
  onSelectCountry: (code: string | null) => void;
}

const WIDTH = 800;
const HEIGHT = 400;

export const GeoDiffusionMap: React.FC<GeoDiffusionMapProps> = ({
  trend,
  lang,
  strings,
  activeCountry,
  focusedCountry = null,
  onSelectCountry,
}) => {
  const { theme } = useTheme();
  const tokens = useMemo(() => getThemeTokens(), [theme]);
  const world = useMemo(() => buildWorldProjection(WIDTH, HEIGHT), []);

  const { points, arcs, activeCountriesSet } = useMemo(() => {
    const byCountry = new Map<
      string,
      { code: string; earliestDate: string; count: number; x: number; y: number }
    >();

    for (const step of trend.journey) {
      if (!step.country) continue;
      const code = step.country.toUpperCase();
      const projected = world.centroidsByAlpha2.get(code);
      if (!projected) continue;
      const [x, y] = projected;
      const existing = byCountry.get(code);
      if (!existing) {
        byCountry.set(code, {
          code,
          earliestDate: step.published,
          count: 1,
          x,
          y,
        });
      } else {
        existing.count += 1;
        if (step.published < existing.earliestDate) {
          existing.earliestDate = step.published;
        }
      }
    }

    const byId = new Map(trend.journey.map((s) => [s.id, s]));
    const arcList: Array<{
      key: string;
      fromCode: string;
      toCode: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }> = [];
    const seenArcs = new Set<string>();

    for (const child of trend.journey) {
      if (!child.country) continue;
      for (const edge of child.derives_from) {
        const parent = byId.get(edge.id);
        if (!parent?.country) continue;
        const fromCode = parent.country.toUpperCase();
        const toCode = child.country.toUpperCase();
        if (fromCode === toCode) continue;
        const key = `${fromCode}->${toCode}`;
        if (seenArcs.has(key)) continue;
        const p1 = world.centroidsByAlpha2.get(fromCode);
        const p2 = world.centroidsByAlpha2.get(toCode);
        if (!p1 || !p2) continue;
        seenArcs.add(key);
        arcList.push({
          key,
          fromCode,
          toCode,
          x1: p1[0],
          y1: p1[1],
          x2: p2[0],
          y2: p2[1],
        });
      }
    }

    return {
      points: Array.from(byCountry.values()).sort((a, b) =>
        a.earliestDate.localeCompare(b.earliestDate)
      ),
      arcs: arcList,
      activeCountriesSet: new Set(byCountry.keys()),
    };
  }, [trend, world]);

  const firstCountry = trend.first_seen?.country?.toUpperCase() ?? null;

  return (
    <div className="border border-stage-border bg-stage p-5 text-stage-ink">
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2 text-xs text-stage-muted">
        <span className="inline-flex flex-wrap items-center gap-1 font-mono-tabular text-lapis-bright">
          {points.map((point, index) => (
            <React.Fragment key={point.code}>
              <span>{point.code}</span>
              {index < points.length - 1 && (
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              )}
            </React.Fragment>
          ))}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full border border-stage-border"
        style={{ backgroundColor: tokens.stageElevated }}
        role="img"
        aria-label={t(strings, "story.map_title")}
      >
        <defs>
          <marker
            id="geo-arrow-ochre"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 8 5 L 0 9 z" fill={tokens.ochreBright} />
          </marker>
          <marker
            id="geo-arrow-lapis"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 8 5 L 0 9 z" fill={tokens.lapisBright} />
          </marker>
        </defs>

        <g>
          {world.countries.map((shape) => {
            const isDocumented = shape.alpha2
              ? activeCountriesSet.has(shape.alpha2)
              : false;
            const isSelected =
              shape.alpha2 === activeCountry || shape.alpha2 === focusedCountry;
            return (
              <path
                key={shape.id}
                d={shape.pathD}
                fill={
                  isSelected
                    ? tokens.lapisBright
                    : isDocumented
                      ? tokens.lapis
                      : tokens.stageBorder
                }
                fillOpacity={isSelected ? 0.58 : isDocumented ? 0.32 : 0.72}
                stroke={tokens.stage}
                strokeWidth={0.65}
                className="transition-all duration-200"
              />
            );
          })}
        </g>

        {arcs.map((arc) => {
          const midX = (arc.x1 + arc.x2) / 2;
          const midY = Math.min(arc.y1, arc.y2) - 34;
          const isHighlighted =
            activeCountry === arc.toCode ||
            activeCountry === arc.fromCode ||
            focusedCountry === arc.toCode;
          return (
            <path
              key={arc.key}
              d={`M ${arc.x1} ${arc.y1} Q ${midX} ${midY} ${arc.x2} ${arc.y2}`}
              fill="none"
              stroke={isHighlighted ? tokens.lapisBright : tokens.ochreBright}
              strokeWidth={isHighlighted ? 2.5 : 1.75}
              strokeDasharray={isHighlighted ? undefined : "4 3"}
              className={
                isHighlighted
                  ? "animate-trace-draw transition-all duration-200"
                  : "transition-all duration-200"
              }
              markerEnd={
                isHighlighted ? "url(#geo-arrow-lapis)" : "url(#geo-arrow-ochre)"
              }
            />
          );
        })}

        {points.map((pt, idx) => {
          const isOrigin = pt.code === firstCountry;
          const isActive = pt.code === activeCountry || pt.code === focusedCountry;
          const label = getCountryName(pt.code, lang);
          const hasCloseRightNeighbor = points.some(
            (other, oIdx) =>
              oIdx !== idx &&
              other.x > pt.x - 10 &&
              other.x - pt.x < 125 &&
              Math.abs(other.y - pt.y) < 48
          );
          const anchor = hasCloseRightNeighbor ? "end" : "start";
          const labelDx = hasCloseRightNeighbor ? -11 : 11;
          const labelDy = idx % 2 === 1 && !hasCloseRightNeighbor ? 12 : 4;

          return (
            <g
              key={pt.code}
              transform={`translate(${pt.x}, ${pt.y})`}
              onClick={() =>
                onSelectCountry(activeCountry === pt.code ? null : pt.code)
              }
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectCountry(activeCountry === pt.code ? null : pt.code);
                }
              }}
              aria-label={`${label} (${pt.earliestDate})`}
            >
              {isActive && (
                <circle
                  r={11.5}
                  fill="none"
                  stroke={tokens.lapisBright}
                  strokeWidth={1.5}
                  opacity={0.85}
                />
              )}
              <circle
                r={isActive || isOrigin ? 7.5 : 5.5}
                fill={
                  isActive || isOrigin ? tokens.lapisBright : tokens.stageInk
                }
                stroke={tokens.stage}
                strokeWidth={2}
                className="transition-all duration-200"
              />
              <text
                x={labelDx}
                y={labelDy}
                textAnchor={anchor}
                fill={tokens.stageInk}
                className="font-mono-tabular text-[11px] font-medium"
              >
                {isOrigin ? `t₀ ${pt.code}` : pt.code} · {pt.earliestDate}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
