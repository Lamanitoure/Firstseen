import React, { useMemo } from "react";
import { getCountryName } from "../../core/iso";
import { t } from "../i18n";
import type { ExportedTrendPayload } from "../types";
import { projectIsoCountry } from "../utils/geoCentroids";

interface GeoDiffusionMapProps {
  trend: ExportedTrendPayload;
  lang: string;
  strings: Record<string, string>;
  activeCountry: string | null;
  onSelectCountry: (code: string | null) => void;
}

const WIDTH = 760;
const HEIGHT = 360;

export const GeoDiffusionMap: React.FC<GeoDiffusionMapProps> = ({
  trend,
  lang,
  strings,
  activeCountry,
  onSelectCountry,
}) => {
  const { points, arcs } = useMemo(() => {
    const byCountry = new Map<
      string,
      { code: string; earliestDate: string; count: number; x: number; y: number }
    >();

    for (const step of trend.journey) {
      if (!step.country) continue;
      const code = step.country.toUpperCase();
      const [x, y] = projectIsoCountry(code, WIDTH, HEIGHT);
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
        seenArcs.add(key);
        const [x1, y1] = projectIsoCountry(fromCode, WIDTH, HEIGHT);
        const [x2, y2] = projectIsoCountry(toCode, WIDTH, HEIGHT);
        arcList.push({ key, fromCode, toCode, x1, y1, x2, y2 });
      }
    }

    return {
      points: Array.from(byCountry.values()).sort((a, b) =>
        a.earliestDate.localeCompare(b.earliestDate)
      ),
      arcs: arcList,
    };
  }, [trend]);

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
        className="h-auto w-full border border-hairline bg-[#F6F2EA]"
        role="img"
        aria-label={t(strings, "story.map_title")}
      >
        {/* Equator & Prime Meridian Reference Hairlines */}
        <line
          x1={0}
          y1={HEIGHT / 2}
          x2={WIDTH}
          y2={HEIGHT / 2}
          stroke="#E5E0D5"
          strokeDasharray="3 4"
        />
        <line
          x1={WIDTH / 2}
          y1={0}
          x2={WIDTH / 2}
          y2={HEIGHT}
          stroke="#E5E0D5"
          strokeDasharray="3 4"
        />

        {/* Simplified Continents Silhouette */}
        <g fill="#E6DFD2" stroke="#D7CFC0" strokeWidth={0.8}>
          {/* North & Central America */}
          <path d="M 75 55 L 185 45 L 225 78 L 195 130 L 165 162 L 145 148 L 118 118 L 80 85 Z" />
          {/* South America */}
          <path d="M 210 175 L 258 195 L 265 245 L 236 312 L 216 285 L 204 218 Z" />
          {/* Europe */}
          <path d="M 355 58 L 430 48 L 448 84 L 405 108 L 352 102 Z" />
          {/* Africa */}
          <path d="M 352 118 L 430 118 L 456 168 L 432 252 L 395 256 L 372 195 L 342 152 Z" />
          {/* Asia */}
          <path d="M 445 50 L 620 45 L 665 92 L 615 162 L 545 170 L 490 142 L 448 110 Z" />
          {/* Australia */}
          <path d="M 595 225 L 668 228 L 675 274 L 610 278 Z" />
        </g>

        {/* Chronological Cross-Border Arcs */}
        {arcs.map((arc) => {
          const midX = (arc.x1 + arc.x2) / 2;
          const midY = Math.min(arc.y1, arc.y2) - 28;
          const isHighlighted =
            activeCountry === arc.toCode || activeCountry === arc.fromCode;
          return (
            <path
              key={arc.key}
              d={`M ${arc.x1} ${arc.y1} Q ${midX} ${midY} ${arc.x2} ${arc.y2}`}
              fill="none"
              stroke={isHighlighted ? "#1E3A8A" : "#92400E"}
              strokeWidth={isHighlighted ? 2.4 : 1.7}
              strokeDasharray={isHighlighted ? undefined : "4 3"}
            />
          );
        })}

        {/* Country Nodes */}
        {points.map((pt, idx) => {
          const isOrigin = pt.code === firstCountry;
          const isActive = pt.code === activeCountry;
          const label = getCountryName(pt.code, lang);
          // Avoid horizontal label collisions with close neighbors to the right
          const hasCloseRightNeighbor = points.some(
            (other, oIdx) =>
              oIdx !== idx &&
              other.x > pt.x &&
              other.x - pt.x < 125 &&
              Math.abs(other.y - pt.y) < 18
          );
          const anchor = hasCloseRightNeighbor ? "end" : "start";
          const labelDx = hasCloseRightNeighbor ? -11 : 11;
          const labelDy = idx % 2 === 1 && !hasCloseRightNeighbor ? 14 : 4;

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
                r={isActive || isOrigin ? 8 : 6}
                fill={
                  isActive ? "#1E3A8A" : isOrigin ? "#14532D" : "#1C1917"
                }
                stroke="#FBF9F5"
                strokeWidth={2}
              />
              <text
                x={labelDx}
                y={labelDy}
                textAnchor={anchor}
                className="fill-ink font-mono-tabular text-[11px] font-medium"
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
