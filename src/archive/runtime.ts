import { discoverLocales, loadConfig, loadLocale } from "../core/config";
import { loadRawTrendFiles } from "../core/loader";
import type { GraphBackend } from "../core/reference";
import { validateTrendsCollection } from "../core/validator";
import { RelateBackend } from "../graph/queries";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";

export interface ArchiveRuntime {
  readonly config: AppConfig;
  readonly locales: string[];
  getTrends(): Trend[];
  getBackend(): GraphBackend;
  resolveLang(raw?: unknown): string;
  resolveInterpretation(lang: string): string;
  reloadArchive(): void;
}

function loadValidatedTrends(config: AppConfig, includeFixtures: boolean): Trend[] {
  const rawFiles = loadRawTrendFiles({ includeFixtures });
  const validated = validateTrendsCollection(
    rawFiles.map((file) => ({ fileName: file.fileName, data: file.data })),
    config
  );
  if (!validated.valid) {
    throw new Error(
      `Archive validation failed:\n${validated.issues
        .map((issue) => `[${issue.code}] ${issue.path}: ${issue.message}`)
        .join("\n")}`
    );
  }
  return validated.trends;
}

/**
 * Owns only the validated archive and its Relate projection. HTTP, MCP, and
 * moderation are adapters around this runtime; none may keep a second graph
 * with different reload semantics.
 */
export function createArchiveRuntime(options: {
  includeFixtures: boolean;
  onReload?: () => void;
}): ArchiveRuntime {
  const config = loadConfig();
  const locales = discoverLocales();
  let trends = loadValidatedTrends(config, options.includeFixtures);
  let backend = RelateBackend.fromTrends(trends, config);

  const resolveLang = (raw?: unknown): string => {
    const candidate = typeof raw === "string" ? raw.trim() : "";
    return locales.includes(candidate) ? candidate : config.default_locale;
  };

  const reloadArchive = () => {
    const nextTrends = loadValidatedTrends(config, options.includeFixtures);
    const nextBackend = RelateBackend.fromTrends(nextTrends, config);
    const previousBackend = backend;
    trends = nextTrends;
    backend = nextBackend;
    previousBackend.close();
    options.onReload?.();
  };

  return {
    config,
    locales,
    getTrends: () => trends,
    getBackend: () => backend,
    resolveLang,
    resolveInterpretation: (lang: string) => {
      const strings = loadLocale(resolveLang(lang), config.default_locale);
      return strings["policy.interpretation"] ?? config.interpretation;
    },
    reloadArchive,
  };
}
