import React from "react";
import { AlertTriangle, CheckCircle2, GitMerge, Link2, RefreshCw } from "lucide-react";
import { formatMotifLabel } from "../../../core/motifs";
import { t } from "../../i18n";
import type { RouteState } from "../../types";
import type {
  DraftCrossCheckFinding,
  DraftCrossCheckReport,
} from "../../utils/relateCrossCheck";

interface CrossCheckPanelProps {
  lang: string;
  strings: Record<string, string>;
  enabled: boolean;
  loading: boolean;
  error: string | null;
  report: DraftCrossCheckReport | null;
  trendCount: number;
  trendTitleById: Map<string, string>;
  onEnableAndRun: () => void;
  onRefresh: () => void;
  onApplyCreatorRef: (creatorLocalId: string, ref: string) => void;
  onNavigate: (next: RouteState) => void;
}

export const CrossCheckPanel: React.FC<CrossCheckPanelProps> = ({
  lang,
  strings,
  enabled,
  loading,
  error,
  report,
  trendCount,
  trendTitleById,
  onEnableAndRun,
  onRefresh,
  onApplyCreatorRef,
  onNavigate,
}) => {
  const renderFindingTitle = (finding: DraftCrossCheckFinding): string => {
    switch (finding.kind) {
      case "duplicate_trend_id":
        return t(strings, "contribute.cc_dup_id");
      case "duplicate_url":
        return t(strings, "contribute.cc_dup_url");
      case "creator_match":
        return t(strings, "contribute.cc_creator_match");
      case "account_match":
        return t(strings, "contribute.cc_account_match");
      case "shared_motif":
        return t(strings, "contribute.cc_shared_motif");
      case "earlier_trace":
        return t(strings, "contribute.cc_earlier_trace");
    }
  };

  return (
    <section className="border border-hairline bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono-tabular text-[11px] font-medium text-lapis-ink">
            Relate openCypher · {trendCount} {t(strings, "contribute.cc_trends_unit")}
          </p>
          <h2 className="mt-1 font-display text-base font-semibold text-ink">
            {t(strings, "contribute.cc_title")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t(strings, "contribute.cc_desc")}
          </p>
        </div>

        {!enabled ? (
          <button
            type="button"
            onClick={onEnableAndRun}
            disabled={loading}
            className="shrink-0 cursor-pointer whitespace-nowrap bg-lapis px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-lapis-bright disabled:opacity-50"
          >
            {loading ? t(strings, "graph.loading") : t(strings, "contribute.cc_enable")}
          </button>
        ) : (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border border-hairline bg-paper px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{t(strings, "contribute.cc_rerun")}</span>
          </button>
        )}
      </div>

      {error && (
        <p className="mt-3 border border-ochre-ink/40 bg-paper p-3 font-mono-tabular text-xs text-ochre-ink">
          {error}
        </p>
      )}

      {enabled && report && !loading && (
        <div className="mt-4 space-y-2.5 border-t border-hairline pt-3">
          {report.findings.length === 0 ? (
            <div className="flex items-center gap-2 font-mono-tabular text-xs text-forest-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(strings, "contribute.cc_clean")}</span>
            </div>
          ) : (
            report.findings.map((finding) => {
              const toneClass =
                finding.severity === "conflict"
                  ? "border-ochre-ink/45 text-ochre-ink"
                  : finding.severity === "match"
                    ? "border-lapis-ink/45 text-lapis-ink"
                    : "border-forest-ink/45 text-forest-ink";
              const Icon =
                finding.severity === "conflict"
                  ? AlertTriangle
                  : finding.severity === "match"
                    ? GitMerge
                    : Link2;

              return (
                <div
                  key={finding.id}
                  className={`border bg-paper p-3 text-xs ${toneClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 font-semibold">
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{renderFindingTitle(finding)}</span>
                    </div>
                    {finding.creatorLocalId && finding.suggestedRef && (
                      <button
                        type="button"
                        onClick={() =>
                          onApplyCreatorRef(
                            finding.creatorLocalId!,
                            finding.suggestedRef!
                          )
                        }
                        className="shrink-0 cursor-pointer whitespace-nowrap bg-lapis px-2 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-lapis-bright"
                      >
                        {t(strings, "contribute.cc_apply_ref")}
                      </button>
                    )}
                  </div>

                  <p className="mt-1 break-all font-mono-tabular text-[11px] text-ink-muted">
                    {finding.kind === "shared_motif"
                      ? formatMotifLabel(finding.detail, strings)
                      : finding.detail}
                  </p>

                  {finding.trendIds.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      {finding.trendIds.map((tid) => (
                        <a
                          key={tid}
                          href={`/${lang}/trend/${tid}/`}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate({ view: "trend", lang, trendId: tid });
                          }}
                          className="font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
                        >
                          {trendTitleById.get(tid) ?? tid}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};
