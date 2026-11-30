import React from "react";
import { ArrowRight } from "lucide-react";
import { t } from "../../i18n";
import type { RouteState } from "../../types";
import type {
  GlobalGraphNode,
  GlobalGraphSnapshot,
} from "../../utils/relateRuntime";

interface GlobalNodeInspectorProps {
  lang: string;
  strings: Record<string, string>;
  snapshot: GlobalGraphSnapshot | null;
  selectedNode: GlobalGraphNode | null;
  neighborKeys: Set<string>;
  trendTitleById: Map<string, string>;
  formatNodeLabel: (node: GlobalGraphNode) => string;
  onSelectNode: (node: GlobalGraphNode) => void;
  onNavigate: (next: RouteState) => void;
}

export const GlobalNodeInspector: React.FC<GlobalNodeInspectorProps> = ({
  lang,
  strings,
  snapshot,
  selectedNode,
  neighborKeys,
  trendTitleById,
  formatNodeLabel,
  onSelectNode,
  onNavigate,
}) => {
  return (
    <aside className="min-w-0 flex flex-col justify-between border border-stage-border bg-stage-elevated p-5 text-stage-ink lg:col-span-4">
      <div>
        <p className="font-mono-tabular text-xs font-semibold text-stage-muted">
          t₀ · {t(strings, "global_graph.inspector_title")}
        </p>

        {selectedNode ? (
          <div className="mt-4 space-y-4">
            <div className="border-b border-stage-border pb-4">
              <p className="font-mono-tabular text-xs text-lapis-bright">
                {t(
                  strings,
                  `global_graph.node_${selectedNode.kind.toLowerCase()}`,
                  selectedNode.kind
                )}
                {selectedNode.meta ? ` · ${selectedNode.meta}` : ""}
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-stage-ink">
                {formatNodeLabel(selectedNode)}
              </h2>
            </div>

            <div>
              <p className="font-mono-tabular text-xs text-stage-muted">
                {t(strings, "global_graph.neighbors")} ({neighborKeys.size})
              </p>
              <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto text-xs">
                {Array.from(neighborKeys).map((nKey) => {
                  const neighbor = snapshot?.nodes.find((n) => n.key === nKey);
                  if (!neighbor) return null;
                  return (
                    <li key={nKey}>
                      <button
                        type="button"
                        onClick={() => onSelectNode(neighbor)}
                        className="flex w-full cursor-pointer items-center justify-between border border-stage-border bg-stage px-2.5 py-1.5 text-start transition-colors hover:border-lapis-bright"
                      >
                        <span className="truncate font-medium text-stage-ink">
                          {formatNodeLabel(neighbor)}
                        </span>
                        <span className="ms-2 shrink-0 font-mono-tabular text-[11px] text-stage-muted">
                          {t(
                            strings,
                            `global_graph.node_${neighbor.kind.toLowerCase()}`,
                            neighbor.kind
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-stage-muted">
            {t(strings, "global_graph.inspector_hint")}
          </p>
        )}
      </div>

      {selectedNode && selectedNode.trendIds.length > 0 && (
        <div className="mt-6 space-y-2 border-t border-stage-border pt-4">
          {selectedNode.trendIds.map((tid) => (
            <button
              key={tid}
              type="button"
              onClick={() => onNavigate({ view: "trend", lang, trendId: tid })}
              className="flex w-full cursor-pointer items-center justify-between bg-lapis px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright"
            >
              <span className="truncate">
                {t(strings, "global_graph.open_story")}:{" "}
                {trendTitleById.get(tid) ?? tid}
              </span>
              <ArrowRight
                className="ms-2 h-3.5 w-3.5 shrink-0 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      )}
    </aside>
  );
};
