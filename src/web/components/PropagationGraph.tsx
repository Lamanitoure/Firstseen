import React, { useMemo } from "react";
import { getCountryName, pickLocalizedText } from "../../core/iso";
import { t } from "../i18n";
import type { AppConfig, ExportedTrendPayload } from "../types";
import { getThemeTokens } from "../utils/themeTokens";

interface PropagationGraphProps {
  trend: ExportedTrendPayload;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  highlightedChain: Set<string>;
  selectedStepId: string | null;
  onSelectStep: (stepId: string) => void;
}

export const PropagationGraph: React.FC<PropagationGraphProps> = ({
  trend,
  lang,
  config,
  strings,
  highlightedChain,
  selectedStepId,
  onSelectStep,
}) => {
  const tokens = useMemo(() => getThemeTokens(), []);

  const layout = useMemo(() => {
    const steps = trend.journey;
    const byId = new Map(steps.map((s) => [s.id, s]));
    const depthCache = new Map<string, number>();

    const getDepth = (id: string, visiting = new Set<string>()): number => {
      if (depthCache.has(id)) return depthCache.get(id)!;
      if (visiting.has(id)) return 0;
      visiting.add(id);
      const step = byId.get(id);
      if (!step || step.derives_from.length === 0) {
        depthCache.set(id, 0);
        return 0;
      }
      const d =
        1 +
        Math.max(
          ...step.derives_from.map((edge) => getDepth(edge.id, visiting))
        );
      depthCache.set(id, d);
      return d;
    };

    const columns = new Map<number, typeof steps>();
    for (const step of steps) {
      const col = getDepth(step.id);
      if (!columns.has(col)) columns.set(col, []);
      columns.get(col)!.push(step);
    }

    const maxCol = Math.max(0, ...columns.keys());
    const colWidth = 235;
    const rowHeight = 118;
    const padX = 28;
    const padY = 30;
    const nodeW = 190;
    const nodeH = 82;

    const maxRows = Math.max(1, ...Array.from(columns.values()).map((arr) => arr.length));
    const width = Math.max(680, padX * 2 + (maxCol + 1) * colWidth);
    const height = Math.max(260, padY * 2 + maxRows * rowHeight);

    const positions = new Map<string, { x: number; y: number }>();
    for (const [colIdx, colSteps] of columns.entries()) {
      colSteps.forEach((step, rowIdx) => {
        positions.set(step.id, {
          x: padX + colIdx * colWidth,
          y: padY + rowIdx * rowHeight,
        });
      });
    }

    return { width, height, nodeW, nodeH, positions };
  }, [trend]);

  return (
    <div className="border border-hairline bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="font-semibold uppercase tracking-wider text-ink">
          {t(strings, "story.graph_title")}
        </span>
        <span className="font-mono-tabular">
          {trend.journey.length} {t(strings, "home.steps_count")}
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="h-auto min-w-[640px] w-full"
          role="img"
          aria-label={t(strings, "story.graph_title")}
        >
          <defs>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 8 5 L 0 9 z" fill={tokens.inkMuted} />
            </marker>
            <marker
              id="arrow-lapis"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 8 5 L 0 9 z" fill={tokens.lapis} />
            </marker>
          </defs>

          {/* Derivation Edges (parent -> child flow) */}
          {trend.journey.map((child) =>
            child.derives_from.map((edge, edgeIdx) => {
              const fromPos = layout.positions.get(edge.id);
              const toPos = layout.positions.get(child.id);
              if (!fromPos || !toPos) return null;

              const x1 = fromPos.x + layout.nodeW;
              const y1 = fromPos.y + layout.nodeH / 2;
              const x2 = toPos.x;
              const y2 = toPos.y + layout.nodeH / 2;
              const cx = (x1 + x2) / 2;
              const isSkipEdge = x2 - x1 > 100;

              const isHighlighted =
                highlightedChain.has(edge.id) && highlightedChain.has(child.id);

              const arcOffset = isSkipEdge ? 58 + edgeIdx * 18 : 0;
              const pathD = isSkipEdge
                ? `M ${x1} ${y1 + 14} Q ${cx} ${Math.max(y1, y2) + arcOffset} ${x2} ${y2 + 14}`
                : `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
              const labelY = isSkipEdge
                ? Math.max(y1, y2) + arcOffset * 0.56
                : (y1 + y2) / 2 - 7;

              return (
                <g key={`${edge.id}->${child.id}`}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isHighlighted ? tokens.lapis : tokens.hairline}
                    strokeWidth={isHighlighted ? 2.4 : 1.5}
                    strokeDasharray={isSkipEdge ? "4 3" : undefined}
                    markerEnd={isHighlighted ? "url(#arrow-lapis)" : "url(#arrow-muted)"}
                  />
                  <text
                    x={cx}
                    y={labelY}
                    textAnchor="middle"
                    fill={tokens.inkMuted}
                    className="font-mono-tabular text-[10px]"
                  >
                    {t(strings, `derive.${edge.type}`, edge.type)}
                  </text>
                </g>
              );
            })
          )}

          {/* Content Nodes */}
          {trend.journey.map((step) => {
            const pos = layout.positions.get(step.id);
            if (!pos) return null;
            const isHighlighted = highlightedChain.has(step.id);
            const isSelected = selectedStepId === step.id;
            const isOrigin = trend.first_seen?.id === step.id;
            const title = pickLocalizedText(
              step.title,
              lang,
              config.default_locale
            );
            const countryLabel = step.country
              ? getCountryName(step.country, lang)
              : "";

            return (
              <g
                key={step.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onSelectStep(step.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectStep(step.id);
                  }
                }}
                aria-label={`${step.id}: ${title}`}
              >
                <rect
                  width={layout.nodeW}
                  height={layout.nodeH}
                  rx={2}
                  fill={isSelected ? tokens.stoneWarm : tokens.paper}
                  stroke={
                    isHighlighted || isSelected
                      ? tokens.lapis
                      : isOrigin
                        ? tokens.forest
                        : tokens.hairline
                  }
                  strokeWidth={isHighlighted || isSelected || isOrigin ? 2 : 1}
                />
                <text
                  x={10}
                  y={20}
                  fill={tokens.inkMuted}
                  className="font-mono-tabular text-[10px]"
                >
                  {step.id.toUpperCase()} · {step.published}
                </text>
                <text
                  x={10}
                  y={40}
                  fill={tokens.ink}
                  className="font-sans text-[12px] font-semibold"
                >
                  {title.length > 24 ? `${title.slice(0, 23)}…` : title}
                </text>
                <text
                  x={10}
                  y={62}
                  fill={tokens.inkMuted}
                  className="font-mono-tabular text-[10px]"
                >
                  {step.platform} · {countryLabel || "—"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
