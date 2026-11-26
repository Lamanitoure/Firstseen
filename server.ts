import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { buildSiteArtifacts, DIST_CLIENT_DIR, SITE_DIR } from "./src/cli/build";
import {
  findOrigin,
  pathBetween,
  relatedTrendsAnswer,
} from "./src/core/answers";
import { discoverLocales, loadConfig, ROOT } from "./src/core/config";
import { loadRawTrendFiles } from "./src/core/loader";
import { validateTrendsCollection } from "./src/core/validator";
import { RelateBackend } from "./src/graph/queries";

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === "production";
  const port = Number(process.env.PORT ?? 3000);
  const siteUrl = process.env.SITE_URL ?? `http://localhost:${port}/`;
  const includeFixtures = process.env.FIRSTSEEN_FIXTURES !== "0";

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

  const trends = validated.trends;
  const backend = RelateBackend.fromTrends(trends, config);

  // Ensure /data/*.json, llms.txt, sitemap.xml, robots.txt, and cypher-seed.json are fresh
  buildSiteArtifacts({
    includeFixtures,
    siteUrl,
    copyClientAssets: isProd,
  });

  const app = express();

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, trends: trends.length, locales });
  });

  app.get("/api/trends", (_req, res) => {
    res.sendFile(path.join(SITE_DIR, "data", "index.json"));
  });

  app.get("/api/find-origin", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const lang =
      typeof req.query.lang === "string"
        ? req.query.lang
        : config.default_locale;
    res.json(findOrigin(q, trends, backend, config, { lang, siteUrl }));
  });

  app.get("/api/path-between", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const country =
      typeof req.query.country === "string" ? req.query.country : "";
    const lang =
      typeof req.query.lang === "string"
        ? req.query.lang
        : config.default_locale;
    res.json(
      pathBetween(q, country, trends, backend, config, { lang, siteUrl })
    );
  });

  app.get("/api/related", (req, res) => {
    const trend = typeof req.query.trend === "string" ? req.query.trend : "";
    res.json(relatedTrendsAnswer(trend, trends, backend, config));
  });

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

  app.get("/", (_req, res) => {
    res.redirect(302, `/${config.default_locale}/`);
  });

  if (!isProd) {
    const vite = await createViteServer({
      root: ROOT,
      server: { middlewareMode: true, hmr: false },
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
