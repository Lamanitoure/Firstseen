import React, { useMemo, useState } from "react";
import { ArrowRight, GitBranch, Network, Route, X } from "lucide-react";
import { getCountryName } from "../../../core/iso";
import { formatMotifLabel } from "../../../core/motifs";
import { t } from "../../i18n";
import type {
  CrossTrendHubResult,
  EntityPathResult,
} from "../../utils/relateAnalysis";
import type { GlobalGraphNode, GlobalGraphSnapshot } from "../../utils/relateRuntime";

export type GraphAnalysisMode = "explore" | "hubs" | "path";

interface GraphAnalysisPanelProps {
  lang: string;
  strings: Record<string, string>;
  mode: GraphAnalysisMode;
  snapshot: GlobalGraphSnapshot | null;
  hubs: CrossTrendHubResult[];
  hubsLoading: boolean;
  pathSourceKey: string;
  pathTargetKey: string;
  pathResult: EntityPathResult | null;
  pathLoading: boolean;
  trendTitleById: Map<string, string>;
  formatNodeLabel: (node: GlobalGraphNode) => string;
  onChangeMode: (next: GraphAnalysisMode) => void;
  onChangePathSource: (key: string) => void;
  onChangePathTarget: (key: string) => void;
  onRunPathFinder: () => void;
  onClearPath: () => void;
  onSelectHubNode: (hub: CrossTrendHubResult) => void;
  onInspectCypher: (cypher: string) => void;
}

export const GraphAnalysisPanel: React.FC<GraphAnalysisPanelProps> = ({
  lang,
  strings,
  mode,
  snapshot,
  hubs,
  hubsLoading,
  pathSourceKey,
  pathTargetKey,
  pathResult,
  pathLoading,
  trendTitleById,
  formatNodeLabel,
  onChangeMode,
  onChangePathSource,
  onChangePathTarget,
  onRunPathFinder,
  onClearPath,
  onSelectHubNode,
  onInspectCypher,
}) => {
  const [hubFilter, setHubFilter] = useState<
    "all" | CrossTrendHubResult["entity_kind"]
  >("all");

  const sortedNodes = useMemo(() => {
    if (!snapshot) return [];
    const kindWeight: Record<GlobalGraphNode["kind"], number> = {
      Trend: 0,
      Creator: 1,
      Motif: 2,
      Country: 3,
      Platform: 4,
      Claim: 5,
    };
    return [...snapshot.nodes].sort((a, b) => {
      if (kindWeight[a.kind] !== kindWeight[b.kind]) {
        return kindWeight[a.kind] - kindWeight[b.kind];
      }
      return formatNodeLabel(a).localeCompare(formatNodeLabel(b));
    });
  }, [snapshot, formatNodeLabel]);

  const nodeLabelByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of snapshot?.nodes ?? []) {
      map.set(node.key, formatNodeLabel(node));
    }
    return map;
  }, [snapshot, formatNodeLabel]);

  const filteredHubs = useMemo(() => {
    if (hubFilter === "all") return hubs;
    return hubs.filter((h) => h.entity_kind === hubFilter);
  }, [hubs, hubFilter]);

  const formatHubLabel = (hub: CrossTrendHubResult): string => {
    if (hub.entity_kind === "country") {
      return `${getCountryName(hub.entity_id, lang)} (${hub.entity_id})`;
    }
    if (hub.entity_kind === "platform") {
      return t(strings, `platform.${hub.entity_id}`, hub.label);
    }
    if (hub.entity_kind === "motif") {
      return formatMotifLabel(hub.entity_id, strings);
    }
    return hub.label;
  };

  const formatRawPathNode = (raw: string): string => {
    const direct = nodeLabelByKey.get(raw);
    if (direct) return direct;
    const sep = raw.indexOf(":");
    if (sep <= 0) return raw;
    return raw.slice(sep + 1);
  };

  return (
    <section className="mt-6 border border-stage-border bg-stage-elevated text-stage-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stage-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["explore", Network, t(strings, "global_graph.mode_explore")],
              ["hubs", GitBranch, t(strings, "global_graph.mode_hubs")],
              ["path", Route, t(strings, "global_graph.mode_path")],
            ] as const
          ).map(([tabKey, Icon, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => onChangeMode(tabKey)}
              aria-pressed={mode === tabKey}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border px-3 py-1.5 text-xs transition-colors ${
                mode === tabKey
                  ? "border-lapis-bright bg-lapis font-semibold text-white"
                  : "border-stage-border bg-stage text-stage-muted hover:border-lapis-bright hover:text-stage-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {pathResult?.found && (
          <button
            type="button"
            onClick={onClearPath}
            className="inline-flex cursor-pointer items-center gap-1 border border-stage-border bg-stage px-2.5 py-1 text-xs text-stage-muted transition-colors hover:border-ochre-bright hover:text-ochre-bright"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span>{t(strings, "global_graph.path_clear")}</span>
          </button>
        )}
      </div>

      {mode === "hubs" && (
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-stage-muted">
              {t(strings, "global_graph.hubs_desc")}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(["all", "creator", "motif", "platform", "country"] as const).map(
                (kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setHubFilter(kind)}
                    aria-pressed={hubFilter === kind}
                    className={`cursor-pointer whitespace-nowrap border px-2 py-1 transition-colors ${
                      hubFilter === kind
                        ? "border-stage-ink bg-stage-ink font-semibold text-stage"
                        : "border-stage-border bg-stage text-stage-muted hover:text-stage-ink"
                    }`}
                  >
                    {kind === "all"
                      ? t(strings, "global_graph.filter_all")
                      : t(strings, `global_graph.node_${kind}`, kind)}
                  </button>
                )
              )}
            </div>
          </div>

          {hubsLoading ? (
            <p className="mt-4 font-mono-tabular text-xs text-stage-muted">
              {t(strings, "graph.loading")}
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredHubs.slice(0, 12).map((hub) => (
                <button
                  key={`${hub.entity_kind}:${hub.entity_id}`}
                  type="button"
                  onClick={() => onSelectHubNode(hub)}
                  className="flex w-full min-w-0 cursor-pointer flex-col justify-between overflow-hidden border border-stage-border bg-stage p-3 text-start transition-colors hover:border-lapis-bright"
                >
                  <div className="flex w-full min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-tabular text-[11px] text-lapis-bright">
                        {t(
                          strings,
                          `global_graph.node_${hub.entity_kind}`,
                          hub.entity_kind
                        )}
                      </p>
                      <p className="mt-0.5 truncate font-display text-sm font-semibold text-stage-ink">
                        {formatHubLabel(hub)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono-tabular text-xs font-semibold text-ochre-bright">
                      {hub.trend_count} {t(strings, "global_graph.hub_trends")}
                    </span>
                  </div>

                  <p className="mt-2 w-full truncate font-mono-tabular text-[11px] text-stage-muted">
                    {hub.trend_ids
                      .slice(0, 3)
                      .map((tid) => trendTitleById.get(tid) ?? tid)
                      .join(" · ")}
                    {hub.trend_ids.length > 3
                      ? ` +${hub.trend_ids.length - 3}`
                      : ""}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === "path" && (
        <div className="p-4 sm:p-5">
          <p className="text-xs text-stage-muted">
            {t(strings, "global_graph.path_desc")}
          </p>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <label className="min-w-0 sm:col-span-5">
              <span className="mb-1 block font-mono-tabular text-[11px] text-stage-muted">
                {t(strings, "global_graph.path_from")}
              </span>
              <select
                value={pathSourceKey}
                onChange={(e) => onChangePathSource(e.target.value)}
                className="w-full min-w-0 border border-stage-border bg-stage px-3 py-2 text-xs text-stage-ink focus:border-lapis-bright focus:outline-none"
              >
                {sortedNodes.map((node) => (
                  <option key={node.key} value={node.key}>
                    [{t(strings, `global_graph.node_${node.kind.toLowerCase()}`, node.kind)}]{" "}
                    {formatNodeLabel(node)}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0 sm:col-span-5">
              <span className="mb-1 block font-mono-tabular text-[11px] text-stage-muted">
                {t(strings, "global_graph.path_to")}
              </span>
              <select
                value={pathTargetKey}
                onChange={(e) => onChangePathTarget(e.target.value)}
                className="w-full min-w-0 border border-stage-border bg-stage px-3 py-2 text-xs text-stage-ink focus:border-lapis-bright focus:outline-none"
              >
                {sortedNodes.map((node) => (
                  <option key={node.key} value={node.key}>
                    [{t(strings, `global_graph.node_${node.kind.toLowerCase()}`, node.kind)}]{" "}
                    {formatNodeLabel(node)}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end sm:col-span-2">
              <button
                type="button"
                disabled={
                  pathLoading ||
                  !pathSourceKey ||
                  !pathTargetKey ||
                  pathSourceKey === pathTargetKey
                }
                onClick={onRunPathFinder}
                className="w-full cursor-pointer whitespace-nowrap bg-lapis px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright disabled:cursor-not-allowed disabled:opacity-45"
              >
                {pathLoading
                  ? t(strings, "app.loading")
                  : t(strings, "global_graph.path_find")}
              </button>
            </div>
          </div>

          {pathResult && (
            <div className="mt-4 border border-stage-border bg-stage p-3.5">
              {pathResult.found ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular font-semibold text-ochre-bright">
                      {pathResult.hops} {t(strings, "global_graph.path_hops")}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectCypher(pathResult.cypher)}
                      className="cursor-pointer font-mono-tabular text-xs text-lapis-bright underline-offset-4 hover:underline"
                    >
                      openCypher
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {pathResult.rawNodes.map((raw, idx) => (
                      <React.Fragment key={`${raw}-${idx}`}>
                        {idx > 0 && (
                          <ArrowRight
                            className="h-3 w-3 shrink-0 text-stage-muted rtl:rotate-180"
                            aria-hidden="true"
                          />
                        )}
                        <span className="border border-stage-border bg-stage-elevated px-2 py-0.5 font-mono-tabular text-[11px] text-stage-ink">
                          {formatRawPathNode(raw)}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="font-mono-tabular text-xs text-stage-muted">
                  {t(strings, "global_graph.path_none")}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
