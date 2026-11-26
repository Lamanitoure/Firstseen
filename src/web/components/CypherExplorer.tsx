import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Play } from "lucide-react";
import { t } from "../i18n";
import type { RuleManifestPayload } from "../types";
import {
  getRuleManifest,
  instantiateCypherRule,
  isReadOnlyCypher,
  runReadOnlyCypher,
} from "../utils/relateRuntime";

export type StoryPresetKey =
  | "first_seen"
  | "path_to_country"
  | "lineage_confidence"
  | "platform_bridges"
  | "conflicting_claims"
  | "related_trends";

interface CypherExplorerProps {
  trendId: string;
  activeCountry: string | null;
  firstCountry: string | null;
  syncedRule?: StoryPresetKey | null;
  strings: Record<string, string>;
}

const PRESET_LABELS: Record<StoryPresetKey, string> = {
  first_seen: "graph.preset_first",
  path_to_country: "graph.preset_country",
  lineage_confidence: "graph.preset_lineage",
  platform_bridges: "graph.preset_bridges",
  conflicting_claims: "graph.preset_conflicts",
  related_trends: "graph.preset_related",
};

export const CypherExplorer: React.FC<CypherExplorerProps> = ({
  trendId,
  activeCountry,
  firstCountry,
  syncedRule,
  strings,
}) => {
  const [open, setOpen] = useState(true);
  const [manifest, setManifest] = useState<RuleManifestPayload | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [queryText, setQueryText] = useState("");

  const targetCountry = activeCountry ?? firstCountry;

  const presets = useMemo(() => {
    if (!manifest) return [];
    const orderedKeys: StoryPresetKey[] = [
      "first_seen",
      ...(targetCountry ? (["path_to_country", "lineage_confidence"] as const) : []),
      "platform_bridges",
      "conflicting_claims",
      "related_trends",
    ];
    return orderedKeys
      .map((key) => {
        const rule = manifest.rules.find((r) => r.id === key);
        if (!rule) return null;
        return {
          id: key,
          label: t(strings, PRESET_LABELS[key], key),
          query: instantiateCypherRule(rule.cypher, {
            trend: trendId,
            ...(targetCountry ? { country: targetCountry } : {}),
          }),
        };
      })
      .filter((p): p is { id: StoryPresetKey; label: string; query: string } => Boolean(p));
  }, [manifest, trendId, targetCountry, strings]);

  const executeQuery = useCallback(
    async (cypher: string) => {
      if (!cypher.trim()) return;
      setError(null);
      if (!isReadOnlyCypher(cypher)) {
        setError(t(strings, "graph.read_only_error"));
        return;
      }
      try {
        const result = await runReadOnlyCypher(cypher);
        setColumns(result.columns);
        setRows(result.rows);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Cypher error");
      }
    },
    [strings]
  );

  // Boot shared Relate runtime and load rule manifest from /data/rules.json
  useEffect(() => {
    if (!open || ready) return;
    let active = true;
    setLoading(true);
    setError(null);

    getRuleManifest()
      .then((loadedManifest) => {
        if (!active) return;
        setManifest(loadedManifest);
        setReady(true);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "WASM initialization error");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, ready]);

  // Synchronize active preset whenever trend, country, or story interaction changes
  useEffect(() => {
    if (!ready || presets.length === 0) return;
    const preferredKey: StoryPresetKey =
      syncedRule && presets.some((p) => p.id === syncedRule)
        ? syncedRule
        : activeCountry && presets.some((p) => p.id === "path_to_country")
          ? "path_to_country"
          : presets[0].id;
    const targetPreset = presets.find((p) => p.id === preferredKey) ?? presets[0];
    setQueryText(targetPreset.query);
    void executeQuery(targetPreset.query);
  }, [ready, presets, syncedRule, activeCountry, executeQuery]);

  return (
    <section className="border-t border-hairline pt-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between border border-hairline bg-stone-warm/60 px-4 py-3 text-left text-sm font-medium text-ink transition-colors hover:border-ink/40"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>{t(strings, "graph.inspector_toggle")}</span>
          {activeCountry && (
            <span className="font-mono-tabular text-xs text-lapis">
              · {t(strings, "story.cypher_synced")}: {activeCountry}
            </span>
          )}
        </div>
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
                  if (ready) void executeQuery(preset.query);
                }}
                className={`cursor-pointer border px-2.5 py-1 text-xs transition-colors ${
                  queryText === preset.query
                    ? "border-lapis bg-lapis/10 font-semibold text-lapis"
                    : "border-hairline bg-paper text-ink hover:border-lapis hover:text-lapis"
                }`}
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
                onClick={() => void executeQuery(queryText)}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-ink bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:border-lapis hover:bg-lapis disabled:opacity-50"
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
