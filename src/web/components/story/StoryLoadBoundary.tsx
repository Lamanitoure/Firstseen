import React from "react";
import { ArrowLeft } from "lucide-react";
import { t } from "../../i18n";
import type { ExportedTrendPayload, RouteState } from "../../types";

interface StoryLoadBoundaryProps {
  trend: ExportedTrendPayload | null;
  loading: boolean;
  lang: string;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
  children: (trend: ExportedTrendPayload) => React.ReactNode;
}

export const StoryLoadBoundary: React.FC<StoryLoadBoundaryProps> = ({
  trend,
  loading,
  lang,
  strings,
  onNavigate,
  children,
}) => {
  if (loading) {
    return (
      <div className="fs-container py-16">
        <p className="font-mono-tabular text-sm text-ink-muted">
          {t(strings, "app.loading", "…")}
        </p>
      </div>
    );
  }

  if (!trend) {
    return (
      <div className="fs-container max-w-4xl py-16">
        <h1 className="font-display text-3xl font-semibold text-ink">
          {t(strings, "unknown.title")}
        </h1>
        <p className="mt-3 text-sm text-ink-muted">{t(strings, "unknown.text")}</p>
        <button
          type="button"
          onClick={() => onNavigate({ view: "home", lang })}
          className="fs-button-primary mt-6 inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          <span>{t(strings, "story.back")}</span>
        </button>
      </div>
    );
  }

  return <>{children(trend)}</>;
};
