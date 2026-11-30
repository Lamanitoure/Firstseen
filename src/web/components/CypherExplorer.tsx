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
import { CypherTable } from "./CypherTable";

export type StoryPresetKey =
  | "first_seen"
  | "path_to_country"
  | "lineage_confidence"
  | "platform_bridges"
  | "conflicting_claims"
  | "related_trends"
  | "recurring_creators";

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
  recurring_creators: "graph.preset_recurring",
};

export const CypherExplorer: React.FC<CypherExplorerProps> = ({
  trendId,
  activeCountry,
  firstCountry,
  syncedRule,
  strings,
}) => {
  const [open, setOpen] = useState(false);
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
      "recurring_creators",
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

  useEffect(() => {
    if (syncedRule) {
      setOpen(true);
    }
  }, [syncedRule]);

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
        className="flex w-full cursor-pointer items-center justify-between border border-stage-border bg-stage px-4 py-3 text-start text-sm font-medium text-stage-ink transition-colors hover:border-lapis-bright"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>{t(strings, "graph.inspector_toggle")}</span>
          {activeCountry && (
            <span className="font-mono-tabular text-xs text-lapis-bright">
              · {t(strings, "story.cypher_synced")}: {activeCountry}
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="h-4 w-4 text-stage-muted" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-4 w-4 text-stage-muted rtl:rotate-180" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="border-x border-b border-stage-border bg-stage-elevated p-5 text-stage-ink">
          <p className="text-xs text-stage-muted">
            {t(strings, "graph.inspector_desc")}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-stage-muted">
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
                className={`cursor-pointer whitespace-nowrap border px-2.5 py-1 text-xs transition-colors ${
                  queryText === preset.query
                    ? "border-lapis-bright bg-lapis/25 font-semibold text-stage-ink"
                    : "border-stage-border bg-stage text-stage-muted hover:border-lapis-bright hover:text-stage-ink"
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
              className="w-full border border-stage-border bg-stage p-3 font-mono-tabular text-xs text-stage-ink focus:border-lapis-bright focus:outline-none"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="font-mono-tabular text-xs text-stage-muted">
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
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap bg-lapis px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright disabled:opacity-50"
              >
                <Play className="h-3 w-3" aria-hidden="true" />
                <span>{t(strings, "graph.run_query")}</span>
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-3 border border-ochre-bright/40 bg-stage p-3 font-mono-tabular text-xs text-ochre-bright">
              {error}
            </p>
          )}

          <CypherTable columns={columns} rows={rows} dark />
        </div>
      )}
    </section>
  );
};
