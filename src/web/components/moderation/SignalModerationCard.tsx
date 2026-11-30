import React, { useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  Loader2,
  User,
  X,
  XCircle,
} from "lucide-react";
import type { SignalRecord } from "../../../submissions/types";
import { t } from "../../i18n";
import type { RouteState } from "../../types";

interface SignalModerationCardProps {
  lang: string;
  signal: SignalRecord;
  strings: Record<string, string>;
  busy: boolean;
  onPromote: (signal: SignalRecord) => void;
  onReject: (id: string, note?: string) => void;
  onNavigate: (next: RouteState) => void;
}

export const SignalModerationCard: React.FC<SignalModerationCardProps> = ({
  lang,
  signal,
  strings,
  busy,
  onPromote,
  onReject,
  onNavigate,
}) => {
  const [reviewNote, setReviewNote] = useState("");

  const modeLabel =
    signal.mode === "earlier_trace"
      ? t(strings, "moderation.mode_earlier_trace")
      : t(strings, "moderation.mode_new");

  const statusLabel =
    signal.status === "promoted"
      ? t(strings, "moderation.status_promoted")
      : signal.status === "rejected"
        ? t(strings, "moderation.status_rejected")
        : t(strings, "moderation.status_pending");

  const statusTone =
    signal.status === "promoted"
      ? "text-forest-ink"
      : signal.status === "rejected"
        ? "text-ochre-ink"
        : "text-lapis-ink";

  const provenanceLabel =
    signal.origin === "agent"
      ? signal.agentName
        ? `${t(strings, "moderation.origin_agent")} (${signal.agentName})`
        : t(strings, "moderation.origin_agent")
      : t(strings, "moderation.origin_human");

  return (
    <article className="border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono-tabular text-xs text-ink-muted">
            <span className="font-semibold text-lapis-ink">{signal.id}</span>
            <span aria-hidden="true">·</span>
            <span>{t(strings, "moderation.queue_signal_label")}</span>
            <span aria-hidden="true">·</span>
            <span>{modeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-ink">
              {signal.origin === "agent" ? (
                <Bot className="h-3.5 w-3.5 text-lapis-ink" aria-hidden="true" />
              ) : (
                <User className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              )}
              <span>{provenanceLabel}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{signal.locale.toUpperCase()}</span>
            <span aria-hidden="true">·</span>
            <span>{signal.createdAt.slice(0, 10)}</span>
          </p>

          <h2 className="mt-1.5 font-display text-2xl font-semibold text-ink">
            {signal.trendTitle || signal.targetTrendId || signal.evidenceUrl}
          </h2>
        </div>

        <span className={`font-mono-tabular text-xs font-semibold ${statusTone}`}>
          {statusLabel}
        </span>
      </div>

      <div className="mt-4 space-y-3 text-xs leading-relaxed text-ink">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <a
            href={signal.evidenceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 break-all font-mono-tabular font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
          >
            <span>{signal.evidenceUrl}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>

          <span
            className={`inline-flex items-center gap-1 font-mono-tabular ${
              signal.urlCheck.ok ? "text-forest-ink" : "text-ochre-ink"
            }`}
          >
            {signal.urlCheck.ok ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {signal.urlCheck.ok
                ? t(strings, "contribute.url_reachable")
                : t(strings, "contribute.url_unreachable")}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular text-ink-muted">
          <span>
            {t(strings, "contribute.platform")}:{" "}
            <strong className="text-ink">{signal.platform}</strong>
          </span>
          {signal.publishedApprox && (
            <span>
              {t(strings, "signal.field_date_label")}:{" "}
              <strong className="text-ink">{signal.publishedApprox}</strong>
            </span>
          )}
          {signal.country && (
            <span>
              {t(strings, "contribute.human_country")}:{" "}
              <strong className="text-ink">{signal.country}</strong>
            </span>
          )}
          {signal.targetTrendId && (
            <span>
              {t(strings, "contribute.select_existing_trend")}:{" "}
              <a
                href={`/${lang}/trend/${signal.targetTrendId}/`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({
                    view: "trend",
                    lang,
                    trendId: signal.targetTrendId!,
                  });
                }}
                className="font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
              >
                {signal.targetTrendId}
              </a>
            </span>
          )}
        </div>

        {signal.matchedTrendIds.length > 0 && (
          <div className="border border-ochre-ink/35 bg-paper p-3">
            <p className="font-semibold text-ochre-ink">
              {t(strings, "signal.archive_match_found")}
            </p>
            <div className="mt-1 flex flex-wrap gap-3">
              {signal.matchedTrendIds.map((tid) => (
                <a
                  key={tid}
                  href={`/${lang}/trend/${tid}/`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ view: "trend", lang, trendId: tid });
                  }}
                  className="font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
                >
                  {tid}
                </a>
              ))}
            </div>
          </div>
        )}

        <p className="border border-hairline bg-paper p-3 text-ink">
          {signal.note}
        </p>

        {signal.issueUrl && (
          <p>
            <a
              href={signal.issueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-lapis-ink underline underline-offset-4"
            >
              <span>GitHub Issue #{signal.issueNumber}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </p>
        )}

        {signal.status === "promoted" && signal.promotedSubmissionId && (
          <p className="font-mono-tabular text-forest-ink">
            {t(strings, "moderation.promoted_ref")}: {signal.promotedSubmissionId}
            {signal.promotedTrendId ? ` (${signal.promotedTrendId})` : ""}
          </p>
        )}
      </div>

      {signal.status === "pending" && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <input
            type="text"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={t(strings, "moderation.review_note_placeholder")}
            className="min-w-[220px] flex-1 border border-hairline bg-paper px-3 py-1.5 text-xs text-ink focus:border-lapis focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onReject(signal.id, reviewNote)}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-3.5 py-2 text-xs font-medium text-ochre-ink transition-colors hover:border-ochre-ink disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t(strings, "moderation.reject_cta")}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => onPromote(signal)}
              className="inline-flex cursor-pointer items-center gap-1.5 bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white disabled:opacity-50"
            >
              <span>{t(strings, "moderation.promote_signal_cta")}</span>
              <ArrowRight
                className="h-3.5 w-3.5 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      )}
    </article>
  );
};
