import React, { useMemo } from "react";
import type {
  GlobalGraphNode,
  GlobalGraphSnapshot,
  GlobalNodeKind,
} from "../../utils/relateRuntime";
import { useTheme } from "../../utils/themeContext";
import { getThemeTokens } from "../../utils/themeTokens";
import { computeGlobalGraphLayout } from "./globalGraphUtils";

interface GlobalGraphCanvasProps {
  graph: GlobalGraphSnapshot;
  selectedNodeKey: string | null;
  neighborKeys: Set<string>;
  highlightedNodeKeys?: Set<string>;
  highlightedEdgeKeys?: Set<string>;
  ariaLabel: string;
  emptyLabel: string;
  formatNodeLabel: (node: GlobalGraphNode) => string;
  onSelectNode: (node: GlobalGraphNode) => void;
}

export const GlobalGraphCanvas: React.FC<GlobalGraphCanvasProps> = ({
  graph,
  selectedNodeKey,
  neighborKeys,
  highlightedNodeKeys,
  highlightedEdgeKeys,
  ariaLabel,
  emptyLabel,
  formatNodeLabel,
  onSelectNode,
}) => {
  const { theme } = useTheme();
  const tokens = useMemo(() => getThemeTokens(), [theme]);
  const layout = useMemo(
    () => computeGlobalGraphLayout(graph.nodes),
    [graph.nodes]
  );

  const hasActivePath = Boolean(
    highlightedNodeKeys && highlightedNodeKeys.size > 0
  );

  const nodeColor = (kind: GlobalNodeKind): string => {
    switch (kind) {
      case "Trend":
        return tokens.lapisBright;
      case "Motif":
      case "Country":
        return tokens.forestBright;
      case "Claim":
        return tokens.ochreBright;
      case "Creator":
        return tokens.stageInk;
      case "Platform":
        return tokens.stageMuted;
    }
  };

  if (graph.nodes.length === 0) {
    return (
      <div className="min-w-0 border border-stage-border bg-stage p-10 text-center text-sm text-stage-muted lg:col-span-8">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="min-w-0 border border-stage-border bg-stage p-4 lg:col-span-8">
      <div className="max-h-[680px] w-full min-w-0 overflow-auto">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="h-auto w-full min-w-[540px]"
          role="img"
          aria-label={ariaLabel}
        >
          {[210, 470, 730].map((guideX) => (
            <line
              key={guideX}
              x1={guideX}
              y1={20}
              x2={guideX}
              y2={layout.height - 20}
              stroke={tokens.stageBorder}
              strokeDasharray="3 4"
            />
          ))}

          {graph.edges.map((edge) => {
            const p1 = layout.positions.get(edge.from);
            const p2 = layout.positions.get(edge.to);
            if (!p1 || !p2) return null;
            const isPathEdge = Boolean(highlightedEdgeKeys?.has(edge.key));
            const isIncident =
              selectedNodeKey === edge.from || selectedNodeKey === edge.to;
            const cx = (p1.x + p2.x) / 2;

            let stroke = tokens.stageBorder;
            let strokeWidth = 1.15;
            let opacity = selectedNodeKey && !isIncident ? 0.3 : 0.9;

            if (hasActivePath) {
              if (isPathEdge) {
                stroke = tokens.ochreBright;
                strokeWidth = 2.6;
                opacity = 1;
              } else {
                opacity = 0.16;
              }
            } else if (isIncident) {
              stroke = tokens.lapisBright;
              strokeWidth = 2.1;
              opacity = 1;
            }

            return (
              <path
                key={edge.key}
                d={`M ${p1.x} ${p1.y} C ${cx} ${p1.y}, ${cx} ${p2.y}, ${p2.x} ${p2.y}`}
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                opacity={opacity}
              />
            );
          })}

          {graph.nodes.map((node) => {
            const pos = layout.positions.get(node.key);
            if (!pos) return null;
            const isSelected = selectedNodeKey === node.key;
            const isNeighbor = neighborKeys.has(node.key);
            const isPathNode = Boolean(highlightedNodeKeys?.has(node.key));
            const dimmed = hasActivePath
              ? !isPathNode
              : Boolean(selectedNodeKey) && !isSelected && !isNeighbor;
            const label = formatNodeLabel(node);
            const clippedLabel =
              label.length > 24 ? `${label.slice(0, 23)}…` : label;

            const isLeft = node.kind === "Motif" || node.kind === "Creator";
            const isRight = node.kind === "Platform" || node.kind === "Country";
            const fill = nodeColor(node.kind);

            return (
              <g
                key={node.key}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onSelectNode(node)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectNode(node);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={`${node.kind}: ${label}`}
                className="cursor-pointer"
                opacity={dimmed ? 0.28 : 1}
              >
                {node.kind === "Trend" ? (
                  <g>
                    <rect
                      x={-84}
                      y={-15}
                      width={168}
                      height={30}
                      rx={3}
                      fill={isSelected ? tokens.lapis : tokens.stageElevated}
                      stroke={
                        isPathNode
                          ? tokens.ochreBright
                          : isSelected || isNeighbor
                            ? tokens.lapisBright
                            : tokens.stageMuted
                      }
                      strokeWidth={isPathNode || isSelected ? 2 : 1.2}
                    />
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      fill={tokens.stageInk}
                      className="font-sans text-[11px] font-semibold"
                    >
                      {clippedLabel}
                    </text>
                  </g>
                ) : (
                  <g>
                    <circle
                      r={isPathNode || isSelected ? 8 : 6}
                      fill={
                        isPathNode
                          ? tokens.ochreBright
                          : isSelected
                            ? tokens.lapisBright
                            : fill
                      }
                      stroke={tokens.stage}
                      strokeWidth={2}
                    />
                    <text
                      x={isLeft ? -12 : isRight ? 12 : 0}
                      y={isLeft || isRight ? 4 : -12}
                      textAnchor={
                        isLeft ? "end" : isRight ? "start" : "middle"
                      }
                      fill={
                        isPathNode
                          ? tokens.ochreBright
                          : isSelected
                            ? tokens.lapisBright
                            : tokens.stageInk
                      }
                      className="font-mono-tabular text-[11px] font-medium"
                    >
                      {clippedLabel}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
