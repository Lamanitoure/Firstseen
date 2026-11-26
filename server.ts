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
    const noopClientModule = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay extends HTMLElement {}
`;
    app.get("/@vite/client", (_req, res) => {
      res.type("application/javascript").send(noopClientModule);
    });
    const vite = await createViteServer({
      root: ROOT,
      server: { middlewareMode: true, hmr: false, ws: false },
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
