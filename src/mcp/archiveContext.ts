import path from "node:path";
import { discoverLocales, loadConfig, loadLocale, ROOT } from "../core/config";
import { loadRawTrendFiles, TRENDS_DIR } from "../core/loader";
import { validateTrendsCollection } from "../core/validator";
import { RelateBackend } from "../graph/queries";
import type { GraphBackend } from "../core/reference";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import {
  GitHubSubmissionAdapter,
  resolveGitHubConfig,
} from "../submissions/githubAdapter";
import { LocalSignalStore } from "../submissions/localSignalStore";
import { LocalSubmissionStore } from "../submissions/localStore";
import { SubmissionService } from "../submissions/service";
import { SignalService } from "../submissions/signalService";

export interface ArchiveMcpContext {
  config: AppConfig;
  locales: string[];
  siteUrl: string;
  getTrends: () => Trend[];
  getBackend: () => GraphBackend;
  resolveLang: (raw?: unknown) => string;
  resolveInterpretation: (lang: string) => string;
  signalService: SignalService;
  submissionService: SubmissionService;
}

export function createStandaloneMcpContext(): ArchiveMcpContext {
  const config = loadConfig();
  const locales = discoverLocales();
  const includeFixtures = process.env.FIRSTSEEN_FIXTURES === "1";
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000/";

  const loadValidated = () => {
    const rawFiles = loadRawTrendFiles({ includeFixtures });
    const validated = validateTrendsCollection(
      rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
      config
    );
    if (!validated.valid) {
      throw new Error(
        `Invalid trend data: ${validated.issues.map((i) => `${i.code}:${i.message}`).join("; ")}`
      );
    }
    return validated.trends;
  };

  const state = {
    trends: loadValidated(),
    backend: null as unknown as RelateBackend,
  };
  state.backend = RelateBackend.fromTrends(state.trends, config);

  const reloadArchive = () => {
    const nextTrends = loadValidated();
    const nextBackend = RelateBackend.fromTrends(nextTrends, config);
    const prev = state.backend;
    state.trends = nextTrends;
    state.backend = nextBackend;
    prev.close();
  };

  const storageDir = path.join(ROOT, ".firstseen-data");
  const localStore = new LocalSubmissionStore({
    storageDir,
    trendsDir: TRENDS_DIR,
  });
  const signalStore = new LocalSignalStore({ storageDir });
  const ghConfig = resolveGitHubConfig({
    token: process.env.GITHUB_TOKEN,
    repoSlug: process.env.GITHUB_REPO,
    repoUrl: config.repo_url,
    baseBranch: process.env.GITHUB_BASE_BRANCH,
  });
  const githubAdapter = ghConfig ? new GitHubSubmissionAdapter(ghConfig) : null;

  const runtime = {
    getTrends: () => state.trends,
    reloadArchive,
  };

  const signalService = new SignalService({
    config,
    runtime,
    repository: signalStore,
    remote: githubAdapter,
  });

  const submissionService = new SubmissionService({
    config,
    runtime,
    repository: localStore,
    github: githubAdapter,
    onSubmissionApproved: async (approved) => {
      if (approved.sourceSignalId) {
        await signalService.markPromoted(approved.sourceSignalId, {
          submissionId: approved.id,
          trendId: approved.targetTrendId,
          reviewNote: approved.reviewNote,
        });
      }
    },
  });

  const resolveLang = (raw?: unknown): string => {
    const candidate = typeof raw === "string" ? raw.trim() : "";
    return locales.includes(candidate) ? candidate : config.default_locale;
  };

  const resolveInterpretation = (lang: string): string => {
    const strings = loadLocale(lang, config.default_locale);
    return strings["policy.interpretation"] ?? config.interpretation;
  };

  return {
    config,
    locales,
    siteUrl,
    getTrends: () => state.trends,
    getBackend: () => state.backend,
    resolveLang,
    resolveInterpretation,
    signalService,
    submissionService,
  };
}
