import React from "react";
import { Clock, PencilLine } from "lucide-react";
import { t } from "../../i18n";

interface StoryContributionMenuProps {
  strings: Record<string, string>;
  onReportEarlierTrace: () => void;
  onProposeCorrection: () => void;
}

export const StoryContributionMenu: React.FC<StoryContributionMenuProps> = ({
  strings,
  onReportEarlierTrace,
  onProposeCorrection,
}) => (
  <details className="group relative">
    <summary className="fs-button-secondary flex cursor-pointer list-none items-center gap-1.5 px-3.5 py-2 text-xs [&::-webkit-details-marker]:hidden">
      <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{t(strings, "nav.contribute")}</span>
    </summary>

    <div className="absolute start-0 z-10 mt-2 w-64 border border-hairline bg-paper p-1.5 shadow-lg">
      <button
        type="button"
        onClick={onReportEarlierTrace}
        className="flex w-full cursor-pointer items-center gap-2 px-3 py-2.5 text-start text-xs text-ink transition-colors hover:bg-surface"
      >
        <Clock className="h-3.5 w-3.5 shrink-0 text-lapis-ink" aria-hidden="true" />
        <span>{t(strings, "story.report_earlier_trace")}</span>
      </button>
      <button
        type="button"
        onClick={onProposeCorrection}
        className="flex w-full cursor-pointer items-center gap-2 px-3 py-2.5 text-start text-xs text-ink transition-colors hover:bg-surface"
      >
        <PencilLine className="h-3.5 w-3.5 shrink-0 text-lapis-ink" aria-hidden="true" />
        <span>{t(strings, "story.propose_correction")}</span>
      </button>
    </div>
  </details>
);
