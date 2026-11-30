import React from "react";
import { ArrowUpRight, Share2 } from "lucide-react";
import { pickLocalizedText, pickOriginalText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import { StoryContributionMenu } from "./StoryContributionMenu";

interface PublicStoryHeaderProps {
  trend: ExportedTrendPayload;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onOpenShare: () => void;
  analysisHref: string;
  onOpenAnalysis: () => void;
  onReportEarlierTrace: () => void;
  onProposeCorrection: () => void;
}

export const PublicStoryHeader: React.FC<PublicStoryHeaderProps> = ({
  trend,
  lang,
  config,
  strings,
  onOpenShare,
  analysisHref,
  onOpenAnalysis,
  onReportEarlierTrace,
  onProposeCorrection,
}) => {
  const title = pickOriginalText(trend.names, trend.name_origin_locale);
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);

  return (
    <header className="mt-8 border-b border-hairline pb-10 sm:mt-12 sm:pb-12">
      <p className="font-mono-tabular text-xs font-semibold uppercase tracking-[0.08em] text-lapis-ink">
        {t(strings, `kind.${trend.kind}`, trend.kind)}
      </p>
      <h1 className="mt-3 max-w-4xl font-display text-5xl font-semibold leading-[0.98] tracking-tight text-ink sm:text-7xl">
        {title}
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
        {summary}
      </p>

      <div className="mt-7 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenShare}
          className="fs-button-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(strings, "story.share")}</span>
        </button>
        <StoryContributionMenu
          strings={strings}
          onReportEarlierTrace={onReportEarlierTrace}
          onProposeCorrection={onProposeCorrection}
        />
        <a
          href={analysisHref}
          onClick={(event) => {
            event.preventDefault();
            onOpenAnalysis();
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 px-2 py-2 text-xs font-medium text-ink-muted transition-colors hover:text-lapis-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis"
        >
          <span>{t(strings, "story.open_analysis")}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </header>
  );
};
