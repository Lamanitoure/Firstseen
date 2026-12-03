import crypto from "node:crypto";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { createArchiveRuntime } from "./src/archive/runtime";
import { buildSiteArtifacts, DIST_CLIENT_DIR, SITE_DIR } from "./src/cli/build";
import { NOOP_VITE_CLIENT_MODULE } from "./src/cli/vite-noop";
import {
  findOrigin,
  pathBetween,
  relatedTrendsAnswer,
} from "./src/core/answers";
import { ROOT } from "./src/core/config";
import { TRENDS_DIR } from "./src/core/loader";
import { resolveRobotsHeaderForPath } from "./src/core/seo";
import { createMcpHttpRouter } from "./src/mcp/httpTransport";
import {
  GitHubSubmissionAdapter,
  resolveGitHubConfig,
} from "./src/submissions/githubAdapter";
import { LocalSignalStore } from "./src/submissions/localSignalStore";
import { LocalSubmissionStore } from "./src/submissions/localStore";
import { ModerationAuthManager } from "./src/submissions/moderationAuth";
import { resolveModerationRuntimeConfig } from "./src/submissions/moderationConfig";
import {
  createPostgresPool,
  PostgresSignalStore,
  PostgresSubmissionStore,
} from "./src/submissions/postgresStore";
import type {
  SignalRepository,
  SubmissionRepository,
} from "./src/submissions/repositories";
import { createSubmissionsRouter } from "./src/submissions/routes";
import { SubmissionService } from "./src/submissions/service";
import { SignalService } from "./src/submissions/signalService";
import { resolveStorageBackend } from "./src/submissions/storageConfig";

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === "production";
  const port = Number(process.env.PORT ?? 3000);
  const siteUrl = process.env.SITE_URL?.trim() || `http://localhost:${port}/`;
  const includeFixtures = process.env.FIRSTSEEN_FIXTURES === "1";

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const configuredStorageDir =
    process.env.FIRSTSEEN_STORAGE_DIR?.trim() ||
    (!databaseUrl && isProd ? path.join(ROOT, ".firstseen-data") : undefined);

  const storageBackend = resolveStorageBackend({
    rootDir: ROOT,
    databaseUrl,
    configuredDir: configuredStorageDir,
    nodeEnv: process.env.NODE_ENV,
  });

  let submissionRepo: SubmissionRepository;
  let signalRepo: SignalRepository;
  let authStorageDir: string;

  if (storageBackend.mode === "postgres") {
    const pool = createPostgresPool(storageBackend.databaseUrl);
    const pgSubmissions = new PostgresSubmissionStore({
      db: pool,
      trendsDir: TRENDS_DIR,
    });
    const pgSignals = new PostgresSignalStore({ db: pool });
    const syncedCount = await pgSubmissions.syncPublishedTrendsToDisk();
    if (syncedCount > 0) {
      console.log(`Synced ${syncedCount} approved trend(s) from PostgreSQL.`);
    }
    submissionRepo = pgSubmissions;
    signalRepo = pgSignals;
    authStorageDir = storageBackend.fallbackDir;
  } else {
    submissionRepo = new LocalSubmissionStore({
      storageDir: storageBackend.storageDir,
      trendsDir: TRENDS_DIR,
    });
    signalRepo = new LocalSignalStore({ storageDir: storageBackend.storageDir });
    authStorageDir = storageBackend.storageDir;
  }

  const rebuildArtifacts = () => {
    buildSiteArtifacts({
      includeFixtures,
      siteUrl,
      copyClientAssets: isProd,
      writeGraphSeed: false,
    });
  };

  const archive = createArchiveRuntime({
    includeFixtures,
    onReload: rebuildArtifacts,
  });
  const { config, locales } = archive;

  // Ensure /data/*.json, rules.json, cypher-seed.json, llms.txt, sitemap.xml, and robots.txt are fresh
  rebuildArtifacts();

  const ghConfig = resolveGitHubConfig({
    token: process.env.GITHUB_TOKEN,
    repoSlug: process.env.GITHUB_REPO,
    repoUrl: config.repo_url,
    baseBranch: process.env.GITHUB_BASE_BRANCH,
  });
  const githubAdapter = ghConfig ? new GitHubSubmissionAdapter(ghConfig) : null;
  const archiveRuntime = {
    getTrends: archive.getTrends,
    reloadArchive: archive.reloadArchive,
  };
  const signalService = new SignalService({
    config,
    runtime: archiveRuntime,
    repository: signalRepo,
    remote: githubAdapter,
  });
  const submissionService = new SubmissionService({
    config,
    runtime: archiveRuntime,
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
  const adminSecret =
    process.env.MODERATION_ADMIN_SECRET?.trim() ||
    (isProd ? crypto.randomBytes(24).toString("hex") : undefined);
  const sessionSecret =
    process.env.MODERATION_SESSION_SECRET?.trim() ||
    (isProd ? crypto.randomBytes(24).toString("hex") : undefined);
  if (isProd && (!process.env.MODERATION_ADMIN_SECRET?.trim() || !process.env.MODERATION_SESSION_SECRET?.trim())) {
    console.warn(
      "[AI Studio] MODERATION_ADMIN_SECRET or MODERATION_SESSION_SECRET not set; using ephemeral secrets for this session."
    );
  }
  const moderationConfig = resolveModerationRuntimeConfig({
    nodeEnv: process.env.NODE_ENV,
    adminSecret,
    sessionSecret,
  });
  const moderationAuth = new ModerationAuthManager({
    storageDir: authStorageDir,
    envPasscode: moderationConfig.adminSecret,
    sessionKey: moderationConfig.sessionSecret,
    allowInitialSetup: moderationConfig.allowInitialSetup,
  });

  const app = express();

  app.use((req, res, next) => {
    const robotsHeader = resolveRobotsHeaderForPath(req.path);
    if (robotsHeader) {
      res.setHeader("X-Robots-Tag", robotsHeader);
    }
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, trends: archive.getTrends().length, locales });
  });

  app.get("/api/trends", (_req, res) => {
    res.sendFile(path.join(SITE_DIR, "data", "index.json"));
  });

  app.get("/api/find-origin", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const lang = archive.resolveLang(req.query.lang);
    res.json(
      findOrigin(q, archive.getTrends(), archive.getBackend(), config, {
        lang,
        siteUrl,
        interpretation: archive.resolveInterpretation(lang),
      })
    );
  });

  app.get("/api/path-between", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const country =
      typeof req.query.country === "string" ? req.query.country : "";
    const lang = archive.resolveLang(req.query.lang);
    res.json(
      pathBetween(q, country, archive.getTrends(), archive.getBackend(), config, {
        lang,
        siteUrl,
        interpretation: archive.resolveInterpretation(lang),
      })
    );
  });

  app.get("/api/related", (req, res) => {
    const trend = typeof req.query.trend === "string" ? req.query.trend : "";
    const lang = archive.resolveLang(req.query.lang);
    res.json(
      relatedTrendsAnswer(trend, archive.getTrends(), archive.getBackend(), config, {
        interpretation: archive.resolveInterpretation(lang),
      })
    );
  });

  app.get("/api/hubs", (req, res) => {
    const lang = archive.resolveLang(req.query.lang);
    res.json({
      interpretation: archive.resolveInterpretation(lang),
      hubs: archive.getBackend().crossTrendHubs?.() ?? [],
    });
  });

  app.use(
    "/api",
    createSubmissionsRouter({
      service: submissionService,
      signalService,
      runtime: archiveRuntime,
      config,
      auth: moderationAuth,
      turnstileSiteKey: process.env.TURNSTILE_SITE_KEY,
      turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY,
    })
  );

  app.use(
    "/mcp",
    createMcpHttpRouter({
      config,
      locales,
      siteUrl,
      getTrends: archive.getTrends,
      getBackend: archive.getBackend,
      resolveLang: archive.resolveLang,
      resolveInterpretation: archive.resolveInterpretation,
      signalService,
      submissionService,
    })
  );

  // Machine-readable & static AI endpoints in both dev and prod
  app.use("/data", express.static(path.join(SITE_DIR, "data")));
  app.get("/llms.txt", (_req, res) => {
    res.type("text/plain").sendFile(path.join(SITE_DIR, "llms.txt"));
  });
  app.get("/sitemap.xml", (_req, res) => {
    res.type("application/xml").sendFile(path.join(SITE_DIR, "sitemap.xml"));
  });
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").sendFile(path.join(SITE_DIR, "robots.txt"));
  });

  if (!isProd) {
    app.get("/@vite/client", (_req, res) => {
      res.type("application/javascript").send(NOOP_VITE_CLIENT_MODULE);
    });
    const vite = await createViteServer({
      root: ROOT,
      server: { middlewareMode: true, allowedHosts: true, hmr: false, ws: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    if (fs.existsSync(SITE_DIR)) {
      app.use(express.static(SITE_DIR));
    }
    if (fs.existsSync(DIST_CLIENT_DIR)) {
      app.use(express.static(DIST_CLIENT_DIR));
    }
    app.use((_req, res) => {
      const fallback = fs.existsSync(path.join(DIST_CLIENT_DIR, "index.html"))
        ? path.join(DIST_CLIENT_DIR, "index.html")
        : path.join(SITE_DIR, "index.html");
      res.sendFile(fallback);
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`First Seen listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});
