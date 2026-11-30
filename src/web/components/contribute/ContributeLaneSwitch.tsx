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
  return (
    <div
      role="tablist"
      aria-label={t(strings, "contribute.lane_aria_label")}
      className="mt-6 grid gap-3 sm:grid-cols-2"
    >
      <button
        type="button"
        role="tab"
        aria-selected={lane === "express"}
        onClick={() => onSelectLane("express")}
        className={`flex cursor-pointer items-start gap-3 border p-4 text-start transition-colors ${
          lane === "express"
            ? "fs-surface border-lapis bg-surface"
            : "fs-surface bg-paper hover:border-ink-muted"
        }`}
      >
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border ${
            lane === "express"
              ? "border-lapis bg-lapis text-white"
              : "border-hairline bg-surface text-ink-muted"
          }`}
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-base font-semibold text-ink">
            {t(strings, "signal.lane_title")}
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
            {t(strings, "signal.lane_desc")}
          </span>
        </span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={lane === "dossier"}
        onClick={() => onSelectLane("dossier")}
        className={`flex cursor-pointer items-start gap-3 border p-4 text-start transition-colors ${
          lane === "dossier"
            ? "fs-surface border-lapis bg-surface"
            : "fs-surface bg-paper hover:border-ink-muted"
        }`}
      >
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border ${
            lane === "dossier"
              ? "border-lapis bg-lapis text-white"
              : "border-hairline bg-surface text-ink-muted"
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-base font-semibold text-ink">
            {t(strings, "contribute.lane_dossier_title")}
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
            {t(strings, "contribute.lane_dossier_desc")}
          </span>
        </span>
      </button>
    </div>
  );
};
