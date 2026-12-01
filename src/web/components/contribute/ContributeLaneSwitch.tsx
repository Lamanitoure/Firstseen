import React from "react";
import { FileSpreadsheet, Zap } from "lucide-react";
import type { ContributeLane } from "../../../submissions/types";
import { t } from "../../i18n";

interface ContributeLaneSwitchProps {
  lane: ContributeLane;
  strings: Record<string, string>;
  onSelectLane: (lane: ContributeLane) => void;
}

export const ContributeLaneSwitch: React.FC<ContributeLaneSwitchProps> = ({
  lane,
  strings,
  onSelectLane,
}) => {
  if (lane === "dossier") {
    return (
      <aside className="mt-6 flex items-center justify-between gap-4 border-s-2 border-hairline bg-paper px-4 py-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-lapis-ink" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-ink-muted">
            {t(strings, "signal.lane_desc")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectLane("express")}
          className="shrink-0 cursor-pointer text-xs font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
        >
          {t(strings, "contribute.try_express")}
        </button>
      </aside>
    );
  }

  return (
    <aside className="mt-6 flex items-center justify-between gap-4 border-s-2 border-hairline bg-paper px-4 py-3">
      <button
        type="button"
        onClick={() => onSelectLane("dossier")}
        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
      >
        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t(strings, "contribute.switch_to_dossier")}</span>
      </button>
      <p className="min-w-0 text-xs leading-relaxed text-ink-muted">
        {t(strings, "contribute.lane_dossier_desc")}
      </p>
    </aside>
  );
};
