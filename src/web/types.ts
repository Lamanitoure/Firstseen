import type { AppConfig } from "../schema/config.schema";
import type { ArchiveIndexPayload, ExportedTrendPayload } from "../core/export";

export type { AppConfig, ArchiveIndexPayload, ExportedTrendPayload };

export type RouteState =
  | { view: "home"; lang: string }
  | { view: "trend"; lang: string; trendId: string }
  | { view: "contribute"; lang: string };
