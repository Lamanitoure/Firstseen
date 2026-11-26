import fs from "node:fs";
import path from "node:path";
import { load as loadYaml } from "js-yaml";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { DATA_DIR } from "./config";
import { validateTrendsCollection } from "./validator";

export const TRENDS_DIR = path.join(DATA_DIR, "trends");

export interface RawTrendFile {
  filePath: string;
  fileName: string;
  data: unknown;
}

export function listTrendFiles(trendsDir: string = TRENDS_DIR): string[] {
  if (!fs.existsSync(trendsDir)) {
    return [];
  }
  return fs
    .readdirSync(trendsDir)
    .filter((name) => name.endsWith(".yaml") && !name.startsWith("_"))
    .sort()
    .map((name) => path.join(trendsDir, name));
}

export function loadRawTrendFiles(options?: {
  trendsDir?: string;
  includeFixtures?: boolean;
}): RawTrendFile[] {
  const dir = options?.trendsDir ?? TRENDS_DIR;
  const includeFixtures = options?.includeFixtures ?? false;
  const files = listTrendFiles(dir);
  const results: RawTrendFile[] = [];

  for (const filePath of files) {
    const rawText = fs.readFileSync(filePath, "utf-8");
    const data = loadYaml(rawText);
    const isFixture =
      Boolean(
        data &&
          typeof data === "object" &&
          !Array.isArray(data) &&
          (data as Record<string, unknown>).fixture === true
      );
    if (isFixture && !includeFixtures) {
      continue;
    }
    results.push({
      filePath,
      fileName: path.basename(filePath),
      data,
    });
  }

  return results;
}

export function loadValidatedTrends(
  config: AppConfig,
  options?: {
    trendsDir?: string;
    includeFixtures?: boolean;
  }
): Trend[] {
  const rawFiles = loadRawTrendFiles(options);
  const res = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  if (!res.valid) {
    throw new Error(
      `Invalid trend data:\n${res.issues
        .map((i) => `[${i.code}] ${i.file ?? ""}:${i.path} ${i.message}`)
        .join("\n")}`
    );
  }
  return res.trends;
}
