import React, { useState } from "react";
import { ChevronDown, ChevronRight, Play } from "lucide-react";
import { t } from "../../i18n";
import { CypherTable } from "../CypherTable";

interface GlobalCypherConsoleProps {
  strings: Record<string, string>;
  queryText: string;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  queryError: string | null;
  presets: Array<{ id: string; label: string; cypher: string }>;
  onChangeQuery: (value: string) => void;
  onRunQuery: (cypher: string) => void;
}

export const GlobalCypherConsole: React.FC<GlobalCypherConsoleProps> = ({
  strings,
  queryText,
  columns,
  rows,
  queryError,
  presets,
  onChangeQuery,
  onRunQuery,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <section className="mt-8 border border-stage-border bg-stage-elevated text-stage-ink">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-start transition-colors hover:bg-stage"
      >
        <div>
          <h2 className="font-display text-xl font-semibold text-stage-ink">
            {t(strings, "global_graph.cypher_title")}
          </h2>
          <p className="mt-0.5 text-xs text-stage-muted">
            {t(strings, "graph.inspector_desc")}
          </p>
        </div>
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-stage-muted" aria-hidden="true" />
        ) : (
          <ChevronRight
            className="h-4 w-4 shrink-0 text-stage-muted rtl:rotate-180"
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div className="border-t border-stage-border p-5">
          {presets.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onChangeQuery(preset.cypher);
                    onRunQuery(preset.cypher);
                  }}
                  className="cursor-pointer whitespace-nowrap border border-stage-border bg-stage px-2.5 py-1 text-xs text-stage-ink transition-colors hover:border-lapis-bright hover:text-lapis-bright"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}

          <textarea
            value={queryText}
            onChange={(e) => onChangeQuery(e.target.value)}
            rows={4}
            aria-label="openCypher"
            className="w-full border border-stage-border bg-stage p-3 font-mono-tabular text-xs text-stage-ink focus:border-lapis-bright focus:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="font-mono-tabular text-xs text-stage-muted">
              {rows.length} {t(strings, "graph.rows_count")}
            </span>
            <button
              type="button"
              onClick={() => onRunQuery(queryText)}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap bg-lapis px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>{t(strings, "graph.run_query")}</span>
            </button>
          </div>

          {queryError && (
            <p className="mt-3 border border-ochre-bright/40 bg-stage p-3 font-mono-tabular text-xs text-ochre-bright">
              {queryError}
            </p>
          )}

          <CypherTable columns={columns} rows={rows} dark />
        </div>
      )}
    </section>
  );
};
