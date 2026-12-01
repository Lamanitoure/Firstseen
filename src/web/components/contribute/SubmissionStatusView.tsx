import React, { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock3, XCircle } from "lucide-react";
import type { PublicSubmissionStatus } from "../../../submissions/types";
import { t } from "../../i18n";
import type { RouteState } from "../../types";

interface SubmissionStatusViewProps {
  lang: string;
  strings: Record<string, string>;
  trackingId: string;
  accessToken?: string;
  onNavigate: (next: RouteState) => void;
}

function statusPresentation(status: PublicSubmissionStatus["status"]): {
  labelKey: string;
  Icon: typeof Clock3;
  tone: string;
} {
  switch (status) {
    case "approved":
      return { labelKey: "contribute.status_approved", Icon: CheckCircle2, tone: "text-forest-ink" };
    case "rejected":
      return { labelKey: "contribute.status_rejected", Icon: XCircle, tone: "text-ochre-ink" };
    default:
      return { labelKey: "contribute.status_pending", Icon: Clock3, tone: "text-lapis-ink" };
  }
}

export const SubmissionStatusView: React.FC<SubmissionStatusViewProps> = ({
  lang,
  strings,
  trackingId,
  accessToken,
  onNavigate,
}) => {
  const [status, setStatus] = useState<PublicSubmissionStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setError("contribute.status_access_required");
      return;
    }
    let cancelled = false;
    fetch(`/api/submissions/${encodeURIComponent(trackingId)}/status`, {
      headers: { "x-submission-access-token": accessToken },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("unavailable");
        return (await response.json()) as PublicSubmissionStatus;
      })
      .then((result) => {
        if (!cancelled) setStatus(result);
      })
      .catch(() => {
        if (!cancelled) setError("contribute.status_unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, trackingId]);

  if (!status && !error) {
    return <div className="fs-container py-16 text-sm text-ink-muted">{t(strings, "contribute.status_loading")}</div>;
  }

  const presentation = status ? statusPresentation(status.status) : null;
  const Icon = presentation?.Icon;
  return (
    <div className="fs-container py-12 sm:py-20">
      <section className="mx-auto max-w-2xl border border-hairline bg-surface p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
          {t(strings, "contribute.confirm_kicker")}
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink">
          {t(strings, "contribute.status_title")}
        </h1>

        {error ? (
          <p className="mt-5 text-sm leading-relaxed text-ochre-ink">{t(strings, error)}</p>
        ) : status && Icon && presentation ? (
          <>
            <div className={`mt-6 flex items-center gap-2 text-sm font-semibold ${presentation.tone}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{t(strings, presentation.labelKey)}</span>
            </div>
            <dl className="mt-6 grid gap-4 border-y border-hairline py-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">{t(strings, "contribute.confirm_tracking")}</dt>
                <dd className="mt-1 font-mono-tabular font-semibold text-ink">{status.trackingId}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t(strings, "contribute.status_created")}</dt>
                <dd className="mt-1 text-ink">{new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(new Date(status.createdAt))}</dd>
              </div>
            </dl>
            {status.approvedTrendId && (
              <button
                type="button"
                onClick={() => onNavigate({ view: "trend", lang, trendId: status.approvedTrendId! })}
                className="mt-6 text-xs font-semibold text-lapis-ink underline underline-offset-4"
              >
                {t(strings, "contribute.status_view_archive")}
              </button>
            )}
          </>
        ) : null}

        <button
          type="button"
          onClick={() => onNavigate({ view: "home", lang })}
          className="mt-7 inline-flex items-center gap-1.5 text-xs font-semibold text-lapis-ink underline underline-offset-4"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          {t(strings, "story.back")}
        </button>
      </section>
    </div>
  );
};
