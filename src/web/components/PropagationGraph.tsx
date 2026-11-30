import React, { useMemo } from "react";
import { getCountryName, pickLocalizedText } from "../../core/iso";
import { t } from "../i18n";
import type { AppConfig, ExportedTrendPayload } from "../types";
import { useTheme } from "../utils/themeContext";
import { getThemeTokens } from "../utils/themeTokens";
import { computeDagLayout } from "./story/storyUtils";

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
  const { theme } = useTheme();
  const tokens = useMemo(() => getThemeTokens(), [theme]);
  const layout = useMemo(() => computeDagLayout(trend.journey), [trend.journey]);

  return (
    <div className="border border-stage-border bg-stage p-5 text-stage-ink">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-stage-muted">
        <span className="font-semibold text-stage-ink">
          t₀ · {t(strings, "story.graph_title")}
        </span>
        <span className="font-mono-tabular">
          {trend.journey.length} {t(strings, "home.steps_count")}
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="h-auto w-full min-w-[640px]"
          role="img"
          aria-label={t(strings, "story.graph_title")}
        >
          <defs>
            <marker
              id="dag-arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 8 5 L 0 9 z" fill={tokens.stageMuted} />
            </marker>
            <marker
              id="dag-arrow-lapis"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 8 5 L 0 9 z" fill={tokens.lapisBright} />
            </marker>
          </defs>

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
                    stroke={isHighlighted ? tokens.lapisBright : tokens.stageBorder}
                    strokeWidth={isHighlighted ? 2.4 : 1.6}
                    strokeDasharray={isSkipEdge ? "4 3" : undefined}
                    className={
                      isSkipEdge
                        ? "transition-all duration-200"
                        : "animate-trace-draw transition-all duration-200"
                    }
                    markerEnd={
                      isHighlighted
                        ? "url(#dag-arrow-lapis)"
                        : "url(#dag-arrow-muted)"
                    }
                  />
                  <text
                    x={cx}
                    y={labelY}
                    textAnchor="middle"
                    fill={tokens.stageMuted}
                    className="font-mono-tabular text-[10px]"
                  >
                    {t(strings, `derive.${edge.type}`, edge.type)}
                  </text>
                </g>
              );
            })
          )}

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
                className="cursor-pointer transition-opacity duration-200"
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
                  rx={3}
                  fill={isSelected ? tokens.lapis : tokens.stageElevated}
                  stroke={
                    isSelected
                      ? tokens.stageInk
                      : isHighlighted || isOrigin
                        ? tokens.lapisBright
                        : tokens.stageBorder
                  }
                  strokeWidth={isHighlighted || isSelected || isOrigin ? 2 : 1}
                  className="transition-all duration-200"
                />
                <text
                  x={10}
                  y={20}
                  fill={isSelected ? tokens.stageInk : tokens.lapisBright}
                  className="font-mono-tabular text-[10px]"
                >
                  {isOrigin ? `t₀ · ${step.id.toUpperCase()}` : step.id.toUpperCase()}{" "}
                  · {step.published}
                </text>
                <text
                  x={10}
                  y={42}
                  fill={tokens.stageInk}
                  className="font-sans text-[12px] font-semibold"
                >
                  {title.length > 23 ? `${title.slice(0, 22)}…` : title}
                </text>
                <text
                  x={10}
                  y={64}
                  fill={isSelected ? tokens.stageInk : tokens.stageMuted}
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
