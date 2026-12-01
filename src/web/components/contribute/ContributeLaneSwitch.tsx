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
      <div className="mt-6">
        <button
          type="button"
          onClick={() => onSelectLane("express")}
          className="fs-button-primary inline-flex cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-xs"
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          {t(strings, "contribute.try_express")}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => onSelectLane("dossier")}
        className="fs-button-primary inline-flex cursor-pointer items-center justify-center gap-1.5 px-4 py-2 text-xs"
      >
        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t(strings, "contribute.switch_to_dossier")}</span>
      </button>
    </div>
  );
};
