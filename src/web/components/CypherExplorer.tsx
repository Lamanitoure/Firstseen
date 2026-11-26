import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Play } from "lucide-react";
import wasmUrl from "@relate/relate-wasm/relate_bg.wasm?url";
import {
  createRelateDb,
  executeCypher,
  executeStatements,
  initRelateBrowser,
  type CypherStatement,
  type RelateDb,
} from "../../graph/relate";
import { t } from "../i18n";

interface CypherExplorerProps {
  trendId: string;
  firstCountry: string | null;
  strings: Record<string, string>;
}

const WRITE_KEYWORD_RE = /\b(CREATE|DELETE|DETACH|SET|REMOVE|MERGE|DROP)\b/i;

export const CypherExplorer: React.FC<CypherExplorerProps> = ({
  trendId,
  firstCountry,
  strings,
}) => {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const dbRef = useRef<RelateDb | null>(null);
  const bootingRef = useRef(false);

  const presets = [
    {
      id: "first",
      label: t(strings, "graph.preset_first"),
      query: `MATCH (c:Content)-[:PART_OF]->(:Trend {id: "${trendId}"})\nRETURN c.id AS id, c.published AS published, c.certainty AS certainty\nORDER BY c.published ASC, c.id ASC\nLIMIT 1`,
    },
    {
      id: "chain",
      label: t(strings, "graph.preset_chain"),
      query: `MATCH (child:Content)-[:PART_OF]->(:Trend {id: "${trendId}"})\nOPTIONAL MATCH (child)-[r:DERIVES_FROM]->(parent:Content)\nRETURN child.id AS step, child.published AS published, r.type AS edge_type, parent.id AS parent\nORDER BY child.published ASC`,
    },
    ...(firstCountry
      ? [
          {
            id: "country",
            label: t(strings, "graph.preset_country"),
            query: `MATCH (leaf:Content)-[:PART_OF]->(:Trend {id: "${trendId}"})\nMATCH (leaf)-[:DOCUMENTED_IN]->(co:Country {code: "${firstCountry}"})\nMATCH p = (leaf)-[:DERIVES_FROM*0..10]->(root:Content)\nRETURN co.code AS country, [x IN nodes(p) | x.id] AS chain, length(p) AS hops\nORDER BY hops DESC\nLIMIT 1`,
          },
        ]
      : []),
    {
      id: "conflicts",
      label: t(strings, "graph.preset_conflicts"),
      query: `MATCH (k:Claim)-[:ABOUT]->(:Trend {id: "${trendId}"})\nOPTIONAL MATCH (k)-[:CONTRADICTED_BY]->(c:Content)\nRETURN k.id AS claim, k.certainty AS certainty, collect(c.id) AS contradicted_by`,
    },
  ];

  const [queryText, setQueryText] = useState(presets[0].query);

  useEffect(() => {
    setQueryText(presets[0].query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trendId]);

  useEffect(() => {
    if (!open || ready || bootingRef.current) return;
    bootingRef.current = true;
    let active = true;

    const boot = async () => {
      setLoading(true);
      setError(null);
      try {
        await initRelateBrowser(wasmUrl);
        const res = await fetch("/data/cypher-seed.json");
        if (!res.ok) {
          throw new Error(`Unable to load graph seed (${res.status})`);
        }
        const statements = (await res.json()) as CypherStatement[];
        if (!active) return;
        const db = createRelateDb(false);
        executeStatements(db, statements);
        dbRef.current = db;
        setReady(true);

        const initial = executeCypher(db, queryText);
        setColumns(initial.columns);
        setRows(initial.rows);
      } catch (err) {
        bootingRef.current = false;
        if (active) {
          setError(err instanceof Error ? err.message : "WASM initialization error");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void boot();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ready]);

  const runQuery = (cypher: string) => {
    if (!dbRef.current) return;
    setError(null);
    if (WRITE_KEYWORD_RE.test(cypher)) {
      setError(t(strings, "graph.read_only_error"));
      return;
    }
    try {
      const result = executeCypher(dbRef.current, cypher);
      setColumns(result.columns);
      setRows(result.rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cypher error");
    }
  };

  return (
    <section className="border-t border-hairline pt-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between border border-hairline bg-stone-warm/60 px-4 py-3 text-left text-sm font-medium text-ink transition-colors hover:border-ink/40"
      >
        <span>{t(strings, "graph.inspector_toggle")}</span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="border-x border-b border-hairline bg-white p-5">
          <p className="text-xs text-ink-muted">
            {t(strings, "graph.inspector_desc")}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-muted">
              {t(strings, "graph.preset_label")}:
            </span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setQueryText(preset.query);
                  if (ready) runQuery(preset.query);
                }}
                className="cursor-pointer border border-hairline bg-paper px-2.5 py-1 text-xs text-ink transition-colors hover:border-lapis hover:text-lapis"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <textarea
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              rows={5}
              aria-label="openCypher"
              className="w-full border border-hairline bg-paper p-3 font-mono-tabular text-xs text-ink focus:border-lapis focus:outline-none"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="font-mono-tabular text-xs text-ink-muted">
                {loading
                  ? t(strings, "graph.loading")
                  : ready
                    ? `${rows.length} ${t(strings, "graph.rows_count")}`
                    : ""}
              </span>
              <button
                type="button"
                disabled={!ready}
                onClick={() => runQuery(queryText)}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-ink bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:border-lapis disabled:opacity-50"
              >
                <Play className="h-3 w-3" aria-hidden="true" />
                <span>{t(strings, "graph.run_query")}</span>
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-3 border border-ochre/40 bg-stone-warm p-3 font-mono-tabular text-xs text-ochre">
              {error}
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
        </div>
      )}
    </section>
  );
};
