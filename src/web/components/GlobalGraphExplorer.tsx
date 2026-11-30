import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getCountryName, pickLocalizedText } from "../../core/iso";
import { t } from "../i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  RouteState,
  RuleManifestPayload,
} from "../types";
import {
  findRuleById,
  getRelateRuntime,
  isReadOnlyCypher,
  queryGlobalGraphSnapshot,
  runReadOnlyCypher,
  type GlobalGraphNode,
  type GlobalGraphSnapshot,
  type GlobalNodeKind,
} from "../utils/relateRuntime";
import { GlobalCypherConsole } from "./graph/GlobalCypherConsole";
import { GlobalGraphCanvas } from "./graph/GlobalGraphCanvas";
import { GlobalNodeInspector } from "./graph/GlobalNodeInspector";
import {
  buildNodeCypherQuery,
  collectNeighborKeys,
  excludeFixtureGraphNodes,
  filterGlobalGraph,
  NODE_KIND_ORDER,
} from "./graph/globalGraphUtils";

interface GlobalGraphExplorerProps {
  lang: string;
  config: AppConfig;
  indexData: ArchiveIndexPayload;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

export const GlobalGraphExplorer: React.FC<GlobalGraphExplorerProps> = ({
  lang,
  config,
  indexData,
  strings,
  onNavigate,
}) => {
  const [snapshot, setSnapshot] = useState<GlobalGraphSnapshot | null>(null);
  const [manifest, setManifest] = useState<RuleManifestPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [kindFilter, setKindFilter] = useState<"all" | GlobalNodeKind>("all");
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);
  const [queryText, setQueryText] = useState("");
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [queryError, setQueryError] = useState<string | null>(null);

  const fixtureTrendIds = useMemo(
    () =>
      new Set(indexData.trends.filter((e) => e.fixture).map((e) => e.id)),
    [indexData.trends]
  );

  const trendTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of indexData.trends) {
      if (entry.fixture) continue;
      map.set(
        entry.id,
        pickLocalizedText(entry.names, lang, config.default_locale)
      );
    }
    return map;
  }, [indexData.trends, lang, config.default_locale]);

  const executeQuery = useCallback(
    async (cypher: string) => {
      setQueryError(null);
      if (!isReadOnlyCypher(cypher)) {
        setQueryError(t(strings, "graph.read_only_error"));
        return;
      }
      try {
        const res = await runReadOnlyCypher(cypher);
        setColumns(res.columns);
        setRows(res.rows);
      } catch (err) {
        setQueryError(err instanceof Error ? err.message : "Cypher error");
      }
    },
    [strings]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([getRelateRuntime(), queryGlobalGraphSnapshot()])
      .then(async ([runtime, rawSnap]) => {
        if (!active) return;
        const snap = excludeFixtureGraphNodes(rawSnap, fixtureTrendIds);
        setManifest(runtime.manifest);
        setSnapshot(snap);

        const firstTrendNode =
          snap.nodes.find((n) => n.kind === "Trend") ?? snap.nodes[0];
        if (firstTrendNode) {
          setSelectedNodeKey(firstTrendNode.key);
        }

        const defaultRule = findRuleById(runtime.manifest, "global_connections");
        const initialCypher =
          defaultRule?.cypher ??
          (firstTrendNode ? buildNodeCypherQuery(firstTrendNode) : "");
        if (initialCypher) {
          setQueryText(initialCypher);
          await executeQuery(initialCypher);
        }
        if (active) setLoading(false);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "WASM initialization error"
          );
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [executeQuery, fixtureTrendIds]);

  const formatNodeLabel = useCallback(
    (node: GlobalGraphNode): string => {
      if (node.kind === "Trend") {
        return trendTitleById.get(node.entityId) ?? node.label;
      }
      if (node.kind === "Country") {
        return `${getCountryName(node.entityId, lang)} (${node.entityId})`;
      }
      return node.label;
    },
    [trendTitleById, lang]
  );

  const visibleGraph = useMemo(
    () => filterGlobalGraph(snapshot, kindFilter),
    [snapshot, kindFilter]
  );

  const selectedNode = useMemo(
    () => snapshot?.nodes.find((n) => n.key === selectedNodeKey) ?? null,
    [snapshot, selectedNodeKey]
  );

  const neighborKeys = useMemo(
    () => collectNeighborKeys(snapshot?.edges ?? [], selectedNodeKey),
    [snapshot, selectedNodeKey]
  );

  const handleSelectNode = (node: GlobalGraphNode) => {
    setSelectedNodeKey(node.key);
    const nextCypher = buildNodeCypherQuery(node);
    setQueryText(nextCypher);
    void executeQuery(nextCypher);
  };

  const globalPresets = useMemo(() => {
    const connRule = findRuleById(manifest, "global_connections");
    const creatorRule = findRuleById(manifest, "global_creators");
    return [
      ...(connRule
        ? [
            {
              id: connRule.id,
              label: t(strings, "global_graph.preset_connections"),
              cypher: connRule.cypher,
            },
          ]
        : []),
      ...(creatorRule
        ? [
            {
              id: creatorRule.id,
              label: t(strings, "global_graph.preset_creators"),
              cypher: creatorRule.cypher,
            },
          ]
        : []),
    ];
  }, [manifest, strings]);

  return (
    <div className="bg-stage text-stage-ink">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-14">
        <header className="max-w-3xl">
          <p className="font-mono-tabular text-xs font-medium text-lapis-bright">
            t₀ · {t(strings, "global_graph.kicker")}
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-stage-ink">
            {t(strings, "global_graph.title")}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-stage-muted">
            {t(strings, "global_graph.subtitle")}
          </p>
        </header>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-stage-border py-4 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="me-1 font-medium text-stage-muted">
              {t(strings, "global_graph.filter_label")}:
            </span>
            <button
              type="button"
              onClick={() => setKindFilter("all")}
              aria-pressed={kindFilter === "all"}
              className={`cursor-pointer whitespace-nowrap border px-2.5 py-1 transition-colors ${
                kindFilter === "all"
                  ? "border-stage-ink bg-stage-ink font-semibold text-stage"
                  : "border-stage-border bg-stage-elevated text-stage-muted hover:text-stage-ink"
              }`}
            >
              {t(strings, "global_graph.filter_all")}
            </button>
            {NODE_KIND_ORDER.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setKindFilter(kind)}
                aria-pressed={kindFilter === kind}
                className={`cursor-pointer whitespace-nowrap border px-2.5 py-1 transition-colors ${
                  kindFilter === kind
                    ? "border-lapis bg-lapis font-semibold text-white"
                    : "border-stage-border bg-stage-elevated text-stage-ink hover:border-lapis-bright"
                }`}
              >
                {t(strings, `global_graph.node_${kind.toLowerCase()}`, kind)}
              </button>
            ))}
          </div>

          <p className="font-mono-tabular text-stage-muted">
            {visibleGraph.nodes.length} {t(strings, "global_graph.stats_nodes")} ·{" "}
            {visibleGraph.edges.length} {t(strings, "global_graph.stats_edges")}
          </p>
        </div>

        {loading ? (
          <div className="mt-8 border border-stage-border bg-stage-elevated p-12 text-center font-mono-tabular text-sm text-stage-muted">
            {t(strings, "graph.loading")}
          </div>
        ) : error ? (
          <div className="mt-8 border border-ochre-bright/40 bg-stage-elevated p-6 font-mono-tabular text-xs text-ochre-bright">
            {error}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <GlobalGraphCanvas
              graph={visibleGraph}
              selectedNodeKey={selectedNodeKey}
              neighborKeys={neighborKeys}
              ariaLabel={t(strings, "global_graph.title")}
              emptyLabel={t(strings, "global_graph.empty")}
              formatNodeLabel={formatNodeLabel}
              onSelectNode={handleSelectNode}
            />
            <GlobalNodeInspector
              lang={lang}
              strings={strings}
              snapshot={snapshot}
              selectedNode={selectedNode}
              neighborKeys={neighborKeys}
              trendTitleById={trendTitleById}
              formatNodeLabel={formatNodeLabel}
              onSelectNode={handleSelectNode}
              onNavigate={onNavigate}
            />
          </div>
        )}

        <GlobalCypherConsole
          strings={strings}
          queryText={queryText}
          columns={columns}
          rows={rows}
          queryError={queryError}
          presets={globalPresets}
          onChangeQuery={setQueryText}
          onRunQuery={(cypher) => void executeQuery(cypher)}
        />
      </div>
    </div>
  );
};
