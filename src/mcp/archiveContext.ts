import { createArchiveRuntime } from "../archive/runtime";
import { ROOT } from "../core/config";
import { TRENDS_DIR } from "../core/loader";
import type { GraphBackend } from "../core/reference";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import {
  GitHubSubmissionAdapter,
  resolveGitHubConfig,
} from "../submissions/githubAdapter";
import { LocalSignalStore } from "../submissions/localSignalStore";
import { LocalSubmissionStore } from "../submissions/localStore";
import {
  createPostgresPool,
  PostgresSignalStore,
  PostgresSubmissionStore,
} from "../submissions/postgresStore";
import type {
  SignalRepository,
  SubmissionRepository,
} from "../submissions/repositories";
import { SubmissionService } from "../submissions/service";
import { SignalService } from "../submissions/signalService";
import { resolveStorageBackend } from "../submissions/storageConfig";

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

export async function createStandaloneMcpContext(): Promise<ArchiveMcpContext> {
  const includeFixtures = process.env.FIRSTSEEN_FIXTURES === "1";
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000/";

  const storageBackend = resolveStorageBackend({
    rootDir: ROOT,
    databaseUrl: process.env.DATABASE_URL,
    configuredDir: process.env.FIRSTSEEN_STORAGE_DIR,
    nodeEnv: process.env.NODE_ENV,
  });

  let submissionRepo: SubmissionRepository;
  let signalRepo: SignalRepository;

  if (storageBackend.mode === "postgres") {
    const pool = createPostgresPool(storageBackend.databaseUrl);
    const pgSubmissions = new PostgresSubmissionStore({
      db: pool,
      trendsDir: TRENDS_DIR,
    });
    const pgSignals = new PostgresSignalStore({ db: pool });
    await pgSubmissions.syncPublishedTrendsToDisk();
    submissionRepo = pgSubmissions;
    signalRepo = pgSignals;
  } else {
    submissionRepo = new LocalSubmissionStore({
      storageDir: storageBackend.storageDir,
      trendsDir: TRENDS_DIR,
    });
    signalRepo = new LocalSignalStore({ storageDir: storageBackend.storageDir });
  }

  const archive = createArchiveRuntime({ includeFixtures });
  const { config, locales } = archive;

  const ghConfig = resolveGitHubConfig({
    token: process.env.GITHUB_TOKEN,
    repoSlug: process.env.GITHUB_REPO,
    repoUrl: config.repo_url,
    baseBranch: process.env.GITHUB_BASE_BRANCH,
  });
  const githubAdapter = ghConfig ? new GitHubSubmissionAdapter(ghConfig) : null;

  const runtime = {
    getTrends: archive.getTrends,
    reloadArchive: archive.reloadArchive,
  };

  const signalService = new SignalService({
    config,
    runtime,
    repository: signalRepo,
    remote: githubAdapter,
  });

  const submissionService = new SubmissionService({
    config,
    runtime,
    repository: submissionRepo,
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

  return {
    config,
    locales,
    siteUrl,
    getTrends: archive.getTrends,
    getBackend: archive.getBackend,
    resolveLang: archive.resolveLang,
    resolveInterpretation: archive.resolveInterpretation,
    signalService,
    submissionService,
  };
}
