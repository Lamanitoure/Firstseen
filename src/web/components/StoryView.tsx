import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { t } from "../i18n";
import type { AppConfig, RouteState } from "../types";
import { ShareModal } from "./ShareModal";
import { PublicStoryHeader } from "./story/PublicStoryHeader";
import { PublicStoryTimeline } from "./story/PublicStoryTimeline";
import { StoryLoadBoundary } from "./story/StoryLoadBoundary";
import { usePublicStoryMetadata } from "./story/usePublicStoryMetadata";
import { useTrendRecord } from "./story/useTrendRecord";

interface StoryViewProps {
  trendId: string;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

/** The public reading route. It deliberately has no Relate analysis dependencies. */
export const StoryView: React.FC<StoryViewProps> = ({
  trendId,
  lang,
  config,
  strings,
  onNavigate,
}) => {
  const [shareOpen, setShareOpen] = useState(false);
  const record = useTrendRecord(trendId);
  usePublicStoryMetadata(record.trend, lang, config, strings);

  return (
    <StoryLoadBoundary
      trend={record.trend}
      loading={record.loading}
      lang={lang}
      strings={strings}
      onNavigate={onNavigate}
    >
      {(trend) => (
        <div className="fs-container py-10 sm:py-[4.5rem]">
          <a
            href={`/${lang}/`}
            onClick={(event) => {
              event.preventDefault();
              onNavigate({ view: "home", lang });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-lapis-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{t(strings, "story.back")}</span>
          </a>

          <PublicStoryHeader
            trend={trend}
            lang={lang}
            config={config}
            strings={strings}
            onOpenShare={() => setShareOpen(true)}
            analysisHref={`/${lang}/trend/${trend.id}/analysis/`}
            onOpenAnalysis={() =>
              onNavigate({ view: "trend-analysis", lang, trendId: trend.id })
            }
            onReportEarlierTrace={() =>
              onNavigate({
                view: "contribute",
                lang,
                lane: "express",
                mode: "earlier_trace",
                trendId: trend.id,
              })
            }
            onProposeCorrection={() =>
              onNavigate({
                view: "contribute",
                lang,
                mode: "correction",
                trendId: trend.id,
              })
            }
          />

          <PublicStoryTimeline
            trend={trend}
            lang={lang}
            config={config}
            strings={strings}
          />

          <ShareModal
            open={shareOpen}
            trend={trend}
            lang={lang}
            config={config}
            strings={strings}
            onClose={() => setShareOpen(false)}
          />
        </div>
      )}
    </StoryLoadBoundary>
  );
};
