import React from "react";
import { ArrowLeft, CheckCircle2, ExternalLink, FileSpreadsheet, Plus } from "lucide-react";
import type { SignalCreateResult } from "../../../submissions/types";
import { t } from "../../i18n";
import type { RouteState } from "../../types";

interface SignalConfirmationProps {
  lang: string;
  strings: Record<string, string>;
  result: SignalCreateResult;
  trendTitleById: Map<string, string>;
  onReset: () => void;
  onOpenDossier: () => void;
  onNavigate: (next: RouteState) => void;
}

export const SignalConfirmation: React.FC<SignalConfirmationProps> = ({
  lang,
  strings,
  result,
  trendTitleById,
  onReset,
  onOpenDossier,
  onNavigate,
}) => {
  return (
    <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
      <div className="border border-hairline bg-surface p-8">
        <div className="flex items-center gap-2 text-xs font-semibold text-forest-ink">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t(strings, "signal.confirm_kicker")}</span>
        </div>

        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink">
          {t(strings, "signal.confirm_title")}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          {result.provider === "github"
            ? t(strings, "signal.confirm_desc_github")
            : t(strings, "signal.confirm_desc_local")}
        </p>

        <dl className="mt-6 grid gap-4 border-y border-hairline py-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-muted">
              {t(strings, "contribute.confirm_tracking")}
            </dt>
            <dd className="mt-1 font-mono-tabular text-base font-semibold text-ink">
              {result.trackingId}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">
              {t(strings, "signal.confirm_url_status")}
            </dt>
            <dd className="mt-1 text-sm font-medium text-ink">
              {result.urlCheck.ok
                ? t(strings, "contribute.url_reachable")
                : t(strings, "contribute.url_unreachable")}
            </dd>
          </div>
        </dl>

        {result.matchedTrendIds.length > 0 && (
          <div className="mt-5 border border-hairline bg-paper p-4 text-xs">
            <p className="font-semibold text-ink">
              {t(strings, "signal.archive_match_found")}
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              {result.matchedTrendIds.map((tid) => (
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
          </div>
        )}

        {result.issueUrl && (
          <div className="mt-5">
            <a
              href={result.issueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-lapis-ink underline underline-offset-4 hover:text-ink"
            >
              <span>
                {t(strings, "signal.confirm_view_issue")} #{result.issueNumber}
              </span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ view: "home", lang })}
            className="inline-flex cursor-pointer items-center gap-1.5 bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{t(strings, "story.back")}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "signal.confirm_another")}</span>
          </button>

          <button
            type="button"
            onClick={onOpenDossier}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-paper px-4 py-2 text-xs font-medium text-lapis-ink transition-colors hover:border-lapis"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "contribute.lane_dossier_title")}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
