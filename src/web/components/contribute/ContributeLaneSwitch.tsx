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
      <aside className="fs-surface mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-lapis/10 text-lapis-ink">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">
              {t(strings, "signal.lane_title")}
            </p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-muted">
            {t(strings, "signal.lane_desc")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectLane("express")}
          className="fs-button-secondary inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 px-3.5 py-2 text-xs"
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          {t(strings, "contribute.try_express")}
        </button>
      </aside>
    );
  }

  return (
    <aside className="fs-surface mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-lapis/10 text-lapis-ink">
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">
            {t(strings, "contribute.lane_dossier_title")}
          </p>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-muted">
            {t(strings, "contribute.lane_dossier_desc")}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onSelectLane("dossier")}
        className="fs-button-primary inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 px-3.5 py-2 text-xs"
      >
        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t(strings, "contribute.switch_to_dossier")}</span>
      </button>
    </aside>
  );
};
