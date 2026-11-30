import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { t } from "../../i18n";
import type { UrlCheckEntry } from "./useUrlChecker";

interface UrlHealthBadgeProps {
  entry: UrlCheckEntry | null;
  strings: Record<string, string>;
}

export const UrlHealthBadge: React.FC<UrlHealthBadgeProps> = ({ entry, strings }) => {
  if (!entry) return null;

  if (entry.state === "checking") {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        <span>{t(strings, "contribute.url_checking")}</span>
      </p>
    );
  }

  if (entry.state === "error") {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t(strings, "contribute.url_check_unavailable")}</span>
      </p>
    );
  }

  const { result } = entry;
  if (result.statusCategory === "reachable") {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-forest-ink">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {t(strings, "contribute.url_reachable")}
          {result.statusCode ? ` (${result.statusCode})` : ""}
        </span>
      </p>
    );
  }

  if (result.statusCategory === "redirected") {
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-forest-ink">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t(strings, "contribute.url_redirected")}</span>
      </p>
    );
  }

  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ochre-ink">
      <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {result.statusCategory === "blocked"
          ? t(strings, "contribute.url_blocked")
          : result.statusCategory === "timeout"
            ? t(strings, "contribute.url_timeout")
            : t(strings, "contribute.url_unreachable")}
        {result.statusCode ? ` (${result.statusCode})` : ""}
      </span>
    </p>
  );
};
