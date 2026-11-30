import type { AppConfig } from "../schema/config.schema";
import type { ArchiveIndexPayload, ExportedTrendPayload } from "../core/export";
import type { RuleManifestPayload } from "../graph/queries";
import type { ContributionMode } from "../submissions/types";

export type {
  AppConfig,
  ArchiveIndexPayload,
  ExportedTrendPayload,
  RuleManifestPayload,
};

export type RouteState =
  | { view: "home"; lang: string }
  | { view: "graph"; lang: string }
  | { view: "trend"; lang: string; trendId: string }
  | {
      view: "contribute";
      lang: string;
      prefillUrl?: string;
      mode?: ContributionMode;
      trendId?: string;
    }
  | { view: "moderation"; lang: string };
