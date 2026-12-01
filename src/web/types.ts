import type { AppConfig } from "../schema/config.schema";
import type { ArchiveIndexPayload, ExportedTrendPayload } from "../core/export";
import type { RuleManifestPayload } from "../graph/queries";
import type {
  ContributeLane,
  ContributionMode,
  SignalRecord,
} from "../submissions/types";

export type {
  AppConfig,
  ArchiveIndexPayload,
  ExportedTrendPayload,
  RuleManifestPayload,
};

export type RouteState =
  | { view: "home"; lang: string }
  | { view: "graph"; lang: string }
  | { view: "signal-status"; lang: string; trackingId: string; accessToken?: string }
  | { view: "submission-status"; lang: string; trackingId: string; accessToken?: string }
  | { view: "trend"; lang: string; trendId: string }
  | { view: "trend-analysis"; lang: string; trendId: string }
  | {
      view: "contribute";
      lang: string;
      lane?: ContributeLane;
      prefillUrl?: string;
      mode?: ContributionMode;
      trendId?: string;
      signalId?: string;
      signalPrefill?: SignalRecord;
    }
  | { view: "moderation"; lang: string };
