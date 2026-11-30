import React, { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  X,
} from "lucide-react";
import type { StoredSubmission } from "../../../submissions/types";
import { t } from "../../i18n";

interface ModerationCardProps {
  item: StoredSubmission;
  strings: Record<string, string>;
  busy: boolean;
  onApprove: (id: string, note?: string) => void;
  onReject: (id: string, note?: string) => void;
}

export const ModerationCard: React.FC<ModerationCardProps> = ({
  item,
  strings,
  busy,
  onApprove,
  onReject,
}) => {
  const [showYaml, setShowYaml] = useState(false);
  const [reviewNote, setReviewNote] = useState("");

  const modeLabel =
    item.mode === "earlier_trace"
      ? t(strings, "moderation.mode_earlier_trace")
      : item.mode === "correction"
        ? t(strings, "moderation.mode_correction")
        : t(strings, "moderation.mode_new");

  const statusLabel =
    item.status === "approved"
      ? t(strings, "moderation.status_approved")
      : item.status === "rejected"
        ? t(strings, "moderation.status_rejected")
        : t(strings, "moderation.status_pending");

  const reachableCount = item.urlChecks.filter((c) => c.ok).length;

  return (
    <article className="border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <p className="font-mono-tabular text-xs text-ink-muted">
            <span className="font-semibold text-lapis-ink">{item.id}</span>
            <span aria-hidden="true"> · </span>
            <span>{modeLabel}</span>
            <span aria-hidden="true"> · </span>
            <span>{item.provider === "github" ? "GitHub PR" : t(strings, "moderation.provider_local")}</span>
            <span aria-hidden="true"> · </span>
            <span>{item.createdAt.slice(0, 10)}</span>
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold text-ink">
            {item.trendTitle}
          </h2>
        </div>

        <span
          className={`font-mono-tabular text-xs font-semibold ${
            item.status === "approved"
              ? "text-forest-ink"
              : item.status === "rejected"
                ? "text-ochre-ink"
                : "text-lapis-ink"
          }`}
        >
          {statusLabel}
        </span>
      </div>

      <div className="mt-4 space-y-3 text-xs leading-relaxed text-ink">
        {item.summary.earliestAfter && (
          <p>
            <span className="text-ink-muted">
              {t(strings, "moderation.earliest_trace")}:{" "}
            </span>
            {item.summary.earliestBefore ? (
              <span className="font-mono-tabular">
                {item.summary.earliestBefore} →{" "}
                <strong className="text-lapis-ink">
                  {item.summary.earliestAfter}
                </strong>
              </span>
            ) : (
              <span className="font-mono-tabular font-semibold">
                {item.summary.earliestAfter}
              </span>
            )}
          </p>
        )}

        {item.summary.addedSteps.length > 0 && (
          <div>
            <p className="font-semibold text-ink">
              {t(strings, "moderation.added_steps")} ({item.summary.addedSteps.length})
            </p>
            <ul className="mt-1 space-y-1 text-ink-muted">
              {item.summary.addedSteps.map((step) => (
                <li key={step.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular text-ink">{step.published}</span>
                  <span>— {step.title}</span>
                  <a
                    href={step.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-lapis-ink underline underline-offset-4"
                  >
                    <span>{t(strings, "story.open_original")}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {item.summary.modifiedSteps.length > 0 && (
          <p className="text-ink-muted">
            {t(strings, "moderation.modified_steps")}:{" "}
            {item.summary.modifiedSteps.map((s) => s.title).join(", ")}
          </p>
        )}

        {item.urlChecks.length > 0 && (
          <p className="font-mono-tabular text-ink-muted">
            {t(strings, "moderation.url_checks_summary")}: {reachableCount}/
            {item.urlChecks.length}
          </p>
        )}

        {item.summary.contributorNote && (
          <p className="border border-hairline bg-paper p-3 text-ink">
            {item.summary.contributorNote}
          </p>
        )}

        {item.prUrl && (
          <p>
            <a
              href={item.prUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-lapis-ink underline underline-offset-4"
            >
              <span>GitHub PR #{item.prNumber}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </p>
        )}
      </div>

      {item.yaml && (
        <div className="mt-4 border-t border-hairline pt-3">
          <button
            type="button"
            onClick={() => setShowYaml((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
          >
            {showYaml ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{t(strings, "contribute.technical_preview_toggle")}</span>
          </button>
          {showYaml && (
            <pre className="mt-2 max-h-72 overflow-auto border border-stage-border bg-stage p-3 font-mono-tabular text-xs text-stage-ink">
              {item.yaml}
            </pre>
          )}
        </div>
      )}

      {item.status === "pending" && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <input
            type="text"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={t(strings, "moderation.review_note_placeholder")}
            className="min-w-[220px] flex-1 border border-hairline bg-paper px-3 py-1.5 text-xs text-ink focus:border-lapis focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onReject(item.id, reviewNote)}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-3.5 py-2 text-xs font-medium text-ochre-ink transition-colors hover:border-ochre-ink disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(strings, "moderation.reject_cta")}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onApprove(item.id, reviewNote)}
              className="inline-flex cursor-pointer items-center gap-1.5 bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-forest disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t(strings, "moderation.approve_cta")}</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
};
