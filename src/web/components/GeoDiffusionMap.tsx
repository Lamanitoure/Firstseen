import React, { useMemo } from "react";
import { getCountryName } from "../../core/iso";
import { t } from "../i18n";
import type { ExportedTrendPayload } from "../types";
import { getThemeTokens } from "../utils/themeTokens";
import { buildWorldProjection } from "../utils/worldGeo";

interface GeoDiffusionMapProps {
  trend: ExportedTrendPayload;
  lang: string;
  strings: Record<string, string>;
  activeCountry: string | null;
  onSelectCountry: (code: string | null) => void;
}

const WIDTH = 800;
const HEIGHT = 400;

export const GeoDiffusionMap: React.FC<GeoDiffusionMapProps> = ({
  trend,
  lang,
  strings,
  activeCountry,
  onSelectCountry,
}) => {
  const tokens = useMemo(() => getThemeTokens(), []);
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
    <div className="border border-hairline bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="font-semibold uppercase tracking-wider text-ink">
          {t(strings, "story.map_title")}
        </span>
        <span className="font-mono-tabular">
          {points.map((p) => p.code).join(" -> ")}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full border border-hairline"
        style={{ backgroundColor: tokens.stoneWarm }}
        role="img"
        aria-label={t(strings, "story.map_title")}
      >
        {/* Standard TopoJSON World Countries (Natural Earth 1 Projection) */}
        <g>
          {world.countries.map((shape) => {
            const isDocumented = shape.alpha2
              ? activeCountriesSet.has(shape.alpha2)
              : false;
            const isSelected = shape.alpha2 === activeCountry;
            return (
              <path
                key={shape.id}
                d={shape.pathD}
                fill={
                  isSelected
                    ? tokens.lapis
                    : isDocumented
                      ? tokens.hairline
                      : tokens.limestone
                }
                fillOpacity={isSelected ? 0.22 : isDocumented ? 1 : 0.85}
                stroke={tokens.paper}
                strokeWidth={0.6}
              />
            );
          })}
        </g>

        {/* Chronological Cross-Border Arcs */}
        {arcs.map((arc) => {
          const midX = (arc.x1 + arc.x2) / 2;
          const midY = Math.min(arc.y1, arc.y2) - 30;
          const isHighlighted =
            activeCountry === arc.toCode || activeCountry === arc.fromCode;
          return (
            <path
              key={arc.key}
              d={`M ${arc.x1} ${arc.y1} Q ${midX} ${midY} ${arc.x2} ${arc.y2}`}
              fill="none"
              stroke={isHighlighted ? tokens.lapis : tokens.ochre}
              strokeWidth={isHighlighted ? 2.4 : 1.7}
              strokeDasharray={isHighlighted ? undefined : "4 3"}
            />
          );
        })}

        {/* Documented Country Nodes */}
        {points.map((pt, idx) => {
          const isOrigin = pt.code === firstCountry;
          const isActive = pt.code === activeCountry;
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
              <circle
                r={isActive || isOrigin ? 7.5 : 5.5}
                fill={
                  isActive
                    ? tokens.lapis
                    : isOrigin
                      ? tokens.forest
                      : tokens.ink
                }
                stroke={tokens.paper}
                strokeWidth={2}
              />
              <text
                x={labelDx}
                y={labelDy}
                textAnchor={anchor}
                fill={tokens.ink}
                className="font-mono-tabular text-[11px] font-medium"
              >
                {pt.code} · {pt.earliestDate}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
