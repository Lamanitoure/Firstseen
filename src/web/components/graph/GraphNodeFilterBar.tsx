import React from "react";
import { t } from "../../i18n";
import type { GlobalNodeKind } from "../../utils/relateRuntime";
import { NODE_KIND_ORDER } from "./globalGraphUtils";

interface GraphNodeFilterBarProps {
  strings: Record<string, string>;
  activeKind: "all" | GlobalNodeKind;
  nodeCount: number;
  edgeCount: number;
  onChangeKind: (kind: "all" | GlobalNodeKind) => void;
}

/** Interactive type filter for the public global graph. */
export const GraphNodeFilterBar: React.FC<GraphNodeFilterBarProps> = ({
  strings,
  activeKind,
  nodeCount,
  edgeCount,
  onChangeKind,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stage-border py-3.5 text-xs">
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="me-1 font-medium text-stage-muted">
        {t(strings, "global_graph.filter_label")}:
      </span>
      <button
        type="button"
        onClick={() => onChangeKind("all")}
        aria-pressed={activeKind === "all"}
        className={`cursor-pointer whitespace-nowrap border px-2.5 py-1 transition-colors ${
          activeKind === "all"
            ? "rounded-md border-stage-ink bg-stage-ink font-semibold text-stage"
            : "fs-stage-control text-stage-muted"
        }`}
      >
        {t(strings, "global_graph.filter_all")}
      </button>
      {NODE_KIND_ORDER.map((kind) => (
        <button
          key={kind}
          type="button"
          onClick={() => onChangeKind(kind)}
          aria-pressed={activeKind === kind}
          className={`cursor-pointer whitespace-nowrap border px-2.5 py-1 transition-colors ${
            activeKind === kind
              ? "rounded-md border-lapis bg-lapis font-semibold text-white"
              : "fs-stage-control text-stage-ink"
          }`}
        >
          {t(strings, `global_graph.node_${kind.toLowerCase()}`, kind)}
        </button>
      ))}
    </div>

    <p className="font-mono-tabular text-stage-muted">
      {nodeCount} {t(strings, "global_graph.stats_nodes")} · {edgeCount}{" "}
      {t(strings, "global_graph.stats_edges")}
    </p>
  </div>
);
