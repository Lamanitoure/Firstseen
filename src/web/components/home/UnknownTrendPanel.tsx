import React from "react";
import { ArrowRight } from "lucide-react";
import { t } from "../../i18n";
import type { RouteState } from "../../types";

interface UnknownTrendPanelProps {
  lang: string;
  query: string;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

export const UnknownTrendPanel: React.FC<UnknownTrendPanelProps> = ({
  lang,
  query,
  strings,
  onNavigate,
}) => {
  const prefillUrl = /^https?:\/\//i.test(query.trim()) ? query.trim() : undefined;

  return (
    <div className="mt-8 border border-hairline bg-surface p-8 text-start">
      <p className="font-mono-tabular text-xs font-semibold text-ochre-ink">
        t₀ · 404
      </p>
      <h3 className="mt-2 font-display text-2xl font-semibold text-ink">
        {t(strings, "unknown.title")}
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
        {t(strings, "unknown.text")}
      </p>
      <div className="mt-6 border-t border-hairline pt-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink">
          {t(strings, "unknown.give_title")}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          {t(strings, "unknown.give_text")}
        </p>
        <button
          type="button"
          onClick={() =>
            onNavigate({ view: "contribute", lang, prefillUrl })
          }
          className="mt-5 inline-flex cursor-pointer items-center gap-2 bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white"
        >
          <span>{t(strings, "unknown.cta")}</span>
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
