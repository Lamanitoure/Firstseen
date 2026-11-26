import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Play } from "lucide-react";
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
import { getThemeTokens } from "../utils/themeTokens";

interface GlobalGraphExplorerProps {
  lang: string;
  config: AppConfig;
  indexData: ArchiveIndexPayload;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

const NODE_KIND_ORDER: GlobalNodeKind[] = [
  "Trend",
  "Motif",
  "Creator",
  "Platform",
  "Country",
  "Claim",
];

function buildNodeCypherQuery(node: GlobalGraphNode): string {
  switch (node.kind) {
    case "Trend":
      return [
        `MATCH (t:Trend {id: ${JSON.stringify(node.entityId)}})<-[:PART_OF]-(c:Content)`,
        `OPTIONAL MATCH (c)-[:POSTED_ON]->(p:Platform)`,
        `OPTIONAL MATCH (c)-[:DOCUMENTED_IN]->(co:Country)`,
        `RETURN c.id AS step, c.published AS published, p.name AS platform, co.code AS country, c.certainty AS certainty`,
        `ORDER BY c.published ASC, c.id ASC`,
      ].join("\n");
    case "Motif":
      return [
        `MATCH (t:Trend)-[:USES_MOTIF]->(m:Motif {id: ${JSON.stringify(node.entityId)}})`,
        `RETURN t.id AS trend_id, t.name_default AS trend, m.id AS motif`,
        `ORDER BY t.id ASC`,
      ].join("\n");
    case "Creator":
      return [
        `MATCH (cr:Creator {uid: ${JSON.stringify(node.entityId)}})<-[:BELONGS_TO]-(a:Account)<-[:POSTED_BY]-(c:Content)-[:PART_OF]->(t:Trend)`,
        `RETURN DISTINCT t.id AS trend_id, t.name_default AS trend, a.uid AS account, c.published AS published`,
        `ORDER BY c.published ASC`,
      ].join("\n");
    case "Country":
      return [
        `MATCH (co:Country {code: ${JSON.stringify(node.entityId)}})<-[:DOCUMENTED_IN]-(c:Content)-[:PART_OF]->(t:Trend)`,
        `RETURN t.id AS trend_id, t.name_default AS trend, c.id AS step, c.published AS published, c.certainty AS certainty`,
        `ORDER BY c.published ASC`,
      ].join("\n");
    case "Platform":
      return [
        `MATCH (p:Platform {id: ${JSON.stringify(node.entityId)}})<-[:POSTED_ON]-(c:Content)-[:PART_OF]->(t:Trend)`,
        `RETURN t.id AS trend_id, t.name_default AS trend, count(c) AS clips, min(c.published) AS earliest`,
        `ORDER BY earliest ASC`,
      ].join("\n");
    case "Claim":
      return [
        `MATCH (k:Claim {uid: ${JSON.stringify(node.entityId)}})-[:ABOUT]->(t:Trend)`,
        `OPTIONAL MATCH (k)-[:MADE_BY]->(cr:Creator)`,
        `OPTIONAL MATCH (k)-[:CONTRADICTED_BY]->(c:Content)`,
        `RETURN t.id AS trend_id, k.id AS claim_id, cr.display AS claimant, k.certainty AS certainty, collect(c.id) AS contradicted_by`,
      ].join("\n");
  }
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

  const tokens = useMemo(() => getThemeTokens(), []);

  const trendTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of indexData.trends) {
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
      .then(async ([runtime, snap]) => {
        if (!active) return;
        setManifest(runtime.manifest);
        setSnapshot(snap);

        const firstTrendNode = snap.nodes.find((n) => n.kind === "Trend") ?? snap.nodes[0];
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
          setError(err instanceof Error ? err.message : "WASM initialization error");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [executeQuery]);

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

  const visibleGraph = useMemo(() => {
    if (!snapshot) return { nodes: [], edges: [] };
    if (kindFilter === "all") return snapshot;

    const matchingKeys = new Set(
      snapshot.nodes.filter((n) => n.kind === kindFilter).map((n) => n.key)
    );
    const connectedKeys = new Set(matchingKeys);
    for (const edge of snapshot.edges) {
      if (matchingKeys.has(edge.from) || matchingKeys.has(edge.to)) {
        connectedKeys.add(edge.from);
        connectedKeys.add(edge.to);
      }
    }

    return {
      nodes: snapshot.nodes.filter((n) => connectedKeys.has(n.key)),
      edges: snapshot.edges.filter(
        (e) => connectedKeys.has(e.from) && connectedKeys.has(e.to)
      ),
    };
  }, [snapshot, kindFilter]);

  const layout = useMemo(() => {
    const leftNodes = visibleGraph.nodes.filter(
      (n) => n.kind === "Motif" || n.kind === "Creator"
    );
    const centerNodes = visibleGraph.nodes.filter(
      (n) => n.kind === "Trend" || n.kind === "Claim"
    );
    const rightNodes = visibleGraph.nodes.filter(
      (n) => n.kind === "Platform" || n.kind === "Country"
    );

    const maxRows = Math.max(leftNodes.length, centerNodes.length, rightNodes.length, 4);
    const width = 940;
    const height = Math.max(420, 72 + maxRows * 48);

    const distributeY = (items: GlobalGraphNode[], x: number) => {
      const map = new Map<string, { x: number; y: number }>();
      const usableHeight = height - 80;
      items.forEach((node, idx) => {
        const y =
          items.length === 1
            ? height / 2
            : 40 + (idx * usableHeight) / Math.max(items.length - 1, 1);
        map.set(node.key, { x, y });
      });
      return map;
    };

    const positions = new Map<string, { x: number; y: number }>();
    for (const [k, v] of distributeY(leftNodes, 210)) positions.set(k, v);
    for (const [k, v] of distributeY(centerNodes, 470)) positions.set(k, v);
    for (const [k, v] of distributeY(rightNodes, 730)) positions.set(k, v);

    return { width, height, positions };
  }, [visibleGraph.nodes]);

  const selectedNode = useMemo(
    () => snapshot?.nodes.find((n) => n.key === selectedNodeKey) ?? null,
    [snapshot, selectedNodeKey]
  );

  const neighborKeys = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeKey || !snapshot) return set;
    for (const edge of snapshot.edges) {
      if (edge.from === selectedNodeKey) set.add(edge.to);
      if (edge.to === selectedNodeKey) set.add(edge.from);
    }
    return set;
  }, [snapshot, selectedNodeKey]);

  const handleSelectNode = (node: GlobalGraphNode) => {
    setSelectedNodeKey(node.key);
    const nextCypher = buildNodeCypherQuery(node);
    setQueryText(nextCypher);
    void executeQuery(nextCypher);
  };

  const nodeColor = (kind: GlobalNodeKind): string => {
    switch (kind) {
      case "Trend":
        return tokens.lapis;
      case "Motif":
        return tokens.forest;
      case "Creator":
        return tokens.ink;
      case "Claim":
        return tokens.ochre;
      case "Country":
        return tokens.forest;
      case "Platform":
        return tokens.inkMuted;
    }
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
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-14">
      <header className="max-w-3xl">
        <p className="font-mono-tabular text-xs font-medium uppercase tracking-widest text-lapis">
          {t(strings, "global_graph.kicker")}
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink">
          {t(strings, "global_graph.title")}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          {t(strings, "global_graph.subtitle")}
        </p>
      </header>

      {/* Node Kind Filters & Graph Counts */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-hairline py-4 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-medium text-ink-muted">
            {t(strings, "global_graph.filter_label")}:
          </span>
          <button
            type="button"
            onClick={() => setKindFilter("all")}
            aria-pressed={kindFilter === "all"}
            className={`cursor-pointer border px-2.5 py-1 transition-colors ${
              kindFilter === "all"
                ? "border-ink bg-ink font-semibold text-paper"
                : "border-hairline bg-white text-ink-muted hover:text-ink"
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
              className={`cursor-pointer border px-2.5 py-1 transition-colors ${
                kindFilter === kind
                  ? "border-lapis bg-lapis font-semibold text-paper"
                  : "border-hairline bg-white text-ink hover:border-ink/40"
              }`}
            >
              {t(strings, `global_graph.node_${kind.toLowerCase()}`, kind)}
            </button>
          ))}
        </div>

        <p className="font-mono-tabular text-ink-muted">
          {visibleGraph.nodes.length} {t(strings, "global_graph.stats_nodes")} ·{" "}
          {visibleGraph.edges.length} {t(strings, "global_graph.stats_edges")}
        </p>
      </div>

      {loading ? (
        <div className="mt-8 border border-hairline bg-white p-12 text-center font-mono-tabular text-sm text-ink-muted">
          {t(strings, "graph.loading")}
        </div>
      ) : error ? (
        <div className="mt-8 border border-ochre/40 bg-stone-warm p-6 font-mono-tabular text-xs text-ochre">
          {error}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Connected SVG Canvas */}
          <div className="min-w-0 border border-hairline bg-white p-4 lg:col-span-8">
            {visibleGraph.nodes.length === 0 ? (
              <p className="py-12 text-center text-sm text-ink-muted">
                {t(strings, "global_graph.empty")}
              </p>
            ) : (
              <div className="w-full min-w-0 overflow-x-auto">
                <svg
                  viewBox={`0 0 ${layout.width} ${layout.height}`}
                  className="h-auto w-full min-w-[540px]"
                  role="img"
                  aria-label={t(strings, "global_graph.title")}
                >
                  {/* Column Guide Lines */}
                  <line
                    x1={210}
                    y1={20}
                    x2={210}
                    y2={layout.height - 20}
                    stroke={tokens.hairline}
                    strokeDasharray="3 4"
                  />
                  <line
                    x1={470}
                    y1={20}
                    x2={470}
                    y2={layout.height - 20}
                    stroke={tokens.hairline}
                    strokeDasharray="3 4"
                  />
                  <line
                    x1={730}
                    y1={20}
                    x2={730}
                    y2={layout.height - 20}
                    stroke={tokens.hairline}
                    strokeDasharray="3 4"
                  />

                  {/* Graph Edges */}
                  {visibleGraph.edges.map((edge) => {
                    const p1 = layout.positions.get(edge.from);
                    const p2 = layout.positions.get(edge.to);
                    if (!p1 || !p2) return null;
                    const isIncident =
                      selectedNodeKey === edge.from || selectedNodeKey === edge.to;
                    const cx = (p1.x + p2.x) / 2;
                    return (
                      <path
                        key={edge.key}
                        d={`M ${p1.x} ${p1.y} C ${cx} ${p1.y}, ${cx} ${p2.y}, ${p2.x} ${p2.y}`}
                        fill="none"
                        stroke={isIncident ? tokens.lapis : tokens.hairline}
                        strokeWidth={isIncident ? 2 : 1.1}
                        opacity={selectedNodeKey && !isIncident ? 0.4 : 0.95}
                      />
                    );
                  })}

                  {/* Graph Nodes */}
                  {visibleGraph.nodes.map((node) => {
                    const pos = layout.positions.get(node.key);
                    if (!pos) return null;
                    const isSelected = selectedNodeKey === node.key;
                    const isNeighbor = neighborKeys.has(node.key);
                    const dimmed =
                      Boolean(selectedNodeKey) && !isSelected && !isNeighbor;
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
                        onClick={() => handleSelectNode(node)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectNode(node);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label={`${node.kind}: ${label}`}
                        className="cursor-pointer"
                        opacity={dimmed ? 0.35 : 1}
                      >
                        {node.kind === "Trend" ? (
                          <g>
                            <rect
                              x={-84}
                              y={-17}
                              width={168}
                              height={34}
                              rx={2}
                              fill={isSelected ? tokens.lapis : tokens.paper}
                              stroke={isSelected || isNeighbor ? tokens.lapis : tokens.ink}
                              strokeWidth={isSelected ? 2 : 1.2}
                            />
                            <text
                              x={0}
                              y={4}
                              textAnchor="middle"
                              fill={isSelected ? tokens.paper : tokens.ink}
                              className="font-sans text-[11px] font-semibold"
                            >
                              {clippedLabel}
                            </text>
                          </g>
                        ) : (
                          <g>
                            <circle
                              r={isSelected ? 8 : 6}
                              fill={isSelected ? tokens.lapis : fill}
                              stroke={tokens.paper}
                              strokeWidth={2}
                            />
                            <text
                              x={isLeft ? -12 : isRight ? 12 : 0}
                              y={isLeft || isRight ? 4 : -12}
                              textAnchor={
                                isLeft ? "end" : isRight ? "start" : "middle"
                              }
                              fill={isSelected ? tokens.lapis : tokens.ink}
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
            )}
          </div>

          {/* Node Inspector Panel */}
          <aside className="min-w-0 flex flex-col justify-between border border-hairline bg-stone-warm/60 p-5 lg:col-span-4">
            <div>
              <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {t(strings, "global_graph.inspector_title")}
              </p>

              {selectedNode ? (
                <div className="mt-4 space-y-4">
                  <div className="border-b border-hairline pb-4">
                    <p className="font-mono-tabular text-xs uppercase text-lapis">
                      {t(
                        strings,
                        `global_graph.node_${selectedNode.kind.toLowerCase()}`,
                        selectedNode.kind
                      )}
                      {selectedNode.meta ? ` · ${selectedNode.meta}` : ""}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                      {formatNodeLabel(selectedNode)}
                    </h2>
                  </div>

                  <div>
                    <p className="font-mono-tabular text-xs uppercase tracking-wider text-ink-muted">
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
                              onClick={() => handleSelectNode(neighbor)}
                              className="flex w-full cursor-pointer items-center justify-between border border-hairline bg-paper px-2.5 py-1.5 text-left transition-colors hover:border-lapis"
                            >
                              <span className="truncate font-medium text-ink">
                                {formatNodeLabel(neighbor)}
                              </span>
                              <span className="ml-2 shrink-0 font-mono-tabular text-[11px] uppercase text-ink-muted">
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
                <p className="mt-4 text-sm text-ink-muted">
                  {t(strings, "global_graph.inspector_hint")}
                </p>
              )}
            </div>

            {selectedNode && selectedNode.trendIds.length > 0 && (
              <div className="mt-6 space-y-2 border-t border-hairline pt-4">
                {selectedNode.trendIds.map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onNavigate({ view: "trend", lang, trendId: tid })}
                    className="flex w-full cursor-pointer items-center justify-between border border-ink bg-ink px-3.5 py-2 text-xs font-semibold text-paper transition-colors hover:border-lapis hover:bg-lapis"
                  >
                    <span className="truncate">
                      {t(strings, "global_graph.open_story")}:{" "}
                      {trendTitleById.get(tid) ?? tid}
                    </span>
                    <ArrowRight className="ml-2 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Synchronized Live Relate openCypher Console */}
      <section className="mt-10 border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">
              {t(strings, "global_graph.cypher_title")}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              {t(strings, "graph.inspector_desc")}
            </p>
          </div>
          {globalPresets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {globalPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setQueryText(preset.cypher);
                    void executeQuery(preset.cypher);
                  }}
                  className="cursor-pointer border border-hairline bg-paper px-2.5 py-1 text-xs text-ink transition-colors hover:border-lapis hover:text-lapis"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4">
          <textarea
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            rows={4}
            aria-label="openCypher"
            className="w-full border border-hairline bg-paper p-3 font-mono-tabular text-xs text-ink focus:border-lapis focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="font-mono-tabular text-xs text-ink-muted">
              {rows.length} {t(strings, "graph.rows_count")}
            </span>
            <button
              type="button"
              onClick={() => void executeQuery(queryText)}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-ink bg-ink px-3.5 py-1.5 text-xs font-semibold text-paper transition-colors hover:border-lapis hover:bg-lapis"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>{t(strings, "graph.run_query")}</span>
            </button>
          </div>
        </div>

        {queryError && (
          <p className="mt-3 border border-ochre/40 bg-stone-warm p-3 font-mono-tabular text-xs text-ochre">
            {queryError}
          </p>
        )}

        {columns.length > 0 && (
          <div className="mt-4 overflow-x-auto border border-hairline">
            <table className="w-full border-collapse text-left font-mono-tabular text-xs">
              <thead className="border-b border-hairline bg-stone-warm/70 text-ink">
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="px-3 py-2 font-semibold">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={idx} className="border-b border-hairline last:border-b-0">
                    {columns.map((col) => (
                      <td key={col} className="px-3 py-2 text-ink">
                        {typeof row[col] === "object"
                          ? JSON.stringify(row[col])
                          : String(row[col] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
