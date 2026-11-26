import { z } from "zod";
import { AppConfigSchema } from "./config.schema";
import { TrendSchema } from "./trend.schema";

export * from "./config.schema";
export * from "./trend.schema";

export function exportTrendJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(TrendSchema) as Record<string, unknown>;
}

export function exportConfigJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(AppConfigSchema) as Record<string, unknown>;
}
