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
import { SubmissionService } from "../submissions/service";
import { SignalService } from "../submissions/signalService";
import { resolveSubmissionStorageDir } from "../submissions/storageConfig";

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
  const includeFixtures = process.env.FIRSTSEEN_FIXTURES === "1";
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000/";
  const archive = createArchiveRuntime({ includeFixtures });
  const { config, locales } = archive;

  const ghConfig = resolveGitHubConfig({
    token: process.env.GITHUB_TOKEN,
    repoSlug: process.env.GITHUB_REPO,
    repoUrl: config.repo_url,
    baseBranch: process.env.GITHUB_BASE_BRANCH,
  });
  const githubAdapter = ghConfig ? new GitHubSubmissionAdapter(ghConfig) : null;
  const storageDir = resolveSubmissionStorageDir({
    rootDir: ROOT,
    configuredDir: process.env.FIRSTSEEN_STORAGE_DIR,
    nodeEnv: process.env.NODE_ENV,
    githubConfigured: Boolean(githubAdapter),
  });
  const localStore = new LocalSubmissionStore({
    storageDir,
    trendsDir: TRENDS_DIR,
  });
  const signalStore = new LocalSignalStore({ storageDir });

  const runtime = {
    getTrends: archive.getTrends,
    reloadArchive: archive.reloadArchive,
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
