import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { buildSiteArtifacts, DIST_CLIENT_DIR, SITE_DIR } from "./src/cli/build";
import { NOOP_VITE_CLIENT_MODULE } from "./src/cli/vite-noop";
import {
  findOrigin,
  pathBetween,
  relatedTrendsAnswer,
} from "./src/core/answers";
import {
  discoverLocales,
  loadConfig,
  loadLocale,
  ROOT,
} from "./src/core/config";
import { loadRawTrendFiles, TRENDS_DIR } from "./src/core/loader";
import { validateTrendsCollection } from "./src/core/validator";
import { RelateBackend } from "./src/graph/queries";
import { createMcpHttpRouter } from "./src/mcp/httpTransport";
import {
  GitHubSubmissionAdapter,
  resolveGitHubConfig,
} from "./src/submissions/githubAdapter";
import { LocalSignalStore } from "./src/submissions/localSignalStore";
import { LocalSubmissionStore } from "./src/submissions/localStore";
import { ModerationAuthManager } from "./src/submissions/moderationAuth";
import { createSubmissionsRouter } from "./src/submissions/routes";
import { SubmissionService } from "./src/submissions/service";
import { SignalService } from "./src/submissions/signalService";

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === "production";
  const port = Number(process.env.PORT ?? 3000);
  const siteUrl = process.env.SITE_URL ?? `http://localhost:${port}/`;
  const includeFixtures = process.env.FIRSTSEEN_FIXTURES === "1";

  const config = loadConfig();
  const locales = discoverLocales();
  const rawFiles = loadRawTrendFiles({ includeFixtures });
  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  if (!validated.valid) {
    throw new Error(
      `Archive validation failed:\n${validated.issues
        .map((i) => `[${i.code}] ${i.path}: ${i.message}`)
        .join("\n")}`
    );
  }

  const archiveState = {
    trends: validated.trends,
    backend: RelateBackend.fromTrends(validated.trends, config),
  };

  const resolveLang = (raw: unknown): string => {
    const candidate = typeof raw === "string" ? raw.trim() : "";
    return locales.includes(candidate) ? candidate : config.default_locale;
  };

  const resolveInterpretation = (lang: string): string => {
    const strings = loadLocale(lang, config.default_locale);
    return strings["policy.interpretation"] ?? config.interpretation;
  };

  const rebuildArtifacts = () => {
    buildSiteArtifacts({
      includeFixtures,
      siteUrl,
      copyClientAssets: isProd,
      writeGraphSeed: false,
    });
  };

  const reloadArchive = () => {
    const freshFiles = loadRawTrendFiles({ includeFixtures });
    const freshValidated = validateTrendsCollection(
      freshFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
      config
    );
    if (!freshValidated.valid) {
      throw new Error("Reloaded archive failed validation");
    }
    const nextBackend = RelateBackend.fromTrends(freshValidated.trends, config);
    const prevBackend = archiveState.backend;
    archiveState.trends = freshValidated.trends;
    archiveState.backend = nextBackend;
    prevBackend.close();
    rebuildArtifacts();
  };

  // Ensure /data/*.json, rules.json, cypher-seed.json, llms.txt, sitemap.xml, and robots.txt are fresh
  rebuildArtifacts();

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
  const archiveRuntime = {
    getTrends: () => archiveState.trends,
    reloadArchive,
  };
  const signalService = new SignalService({
    config,
    runtime: archiveRuntime,
    repository: signalStore,
    remote: githubAdapter,
  });
  const submissionService = new SubmissionService({
    config,
    runtime: archiveRuntime,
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
  const moderationAuth = new ModerationAuthManager({
    storageDir,
    envPasscode: process.env.MODERATION_ADMIN_SECRET,
    sessionKey: process.env.MODERATION_SESSION_SECRET,
  });

  const app = express();

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, trends: archiveState.trends.length, locales });
  });

  app.get("/api/trends", (_req, res) => {
    res.sendFile(path.join(SITE_DIR, "data", "index.json"));
  });

  app.get("/api/find-origin", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const lang = resolveLang(req.query.lang);
    res.json(
      findOrigin(q, archiveState.trends, archiveState.backend, config, {
        lang,
        siteUrl,
        interpretation: resolveInterpretation(lang),
      })
    );
  });

  app.get("/api/path-between", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const country =
      typeof req.query.country === "string" ? req.query.country : "";
    const lang = resolveLang(req.query.lang);
    res.json(
      pathBetween(q, country, archiveState.trends, archiveState.backend, config, {
        lang,
        siteUrl,
        interpretation: resolveInterpretation(lang),
      })
    );
  });

  app.get("/api/related", (req, res) => {
    const trend = typeof req.query.trend === "string" ? req.query.trend : "";
    const lang = resolveLang(req.query.lang);
    res.json(
      relatedTrendsAnswer(trend, archiveState.trends, archiveState.backend, config, {
        interpretation: resolveInterpretation(lang),
      })
    );
  });

  app.get("/api/hubs", (req, res) => {
    const lang = resolveLang(req.query.lang);
    res.json({
      interpretation: resolveInterpretation(lang),
      hubs: archiveState.backend.crossTrendHubs(),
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
      getTrends: () => archiveState.trends,
      getBackend: () => archiveState.backend,
      resolveLang,
      resolveInterpretation,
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
