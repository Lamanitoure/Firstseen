import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exportTrendJsonSchema } from "../schema/index";
import {
  discoverLocales,
  getCountryName,
  loadConfig,
  loadLocale,
  pickLocalizedText,
  ROOT,
} from "../core/config";
import {
  buildClaimReviewJsonLd,
  buildIndex,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  buildTrendJson,
} from "../core/export";
import { loadRawTrendFiles } from "../core/loader";
import { validateTrendsCollection } from "../core/validator";
import { buildSeedStatements } from "../graph/builder";
import type { Trend } from "../schema/trend.schema";
import type { AppConfig } from "../schema/config.schema";

export const SITE_DIR = path.join(ROOT, "site");
export const DIST_CLIENT_DIR = path.join(ROOT, "dist", "client");

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildStoryNoscriptHtml(
  trend: Trend,
  lang: string,
  config: AppConfig,
  strings: Record<string, string>
): string {
  const name = pickLocalizedText(trend.names, lang, config.default_locale);
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  const stepsHtml = [...trend.contents]
    .sort((a, b) => a.published.localeCompare(b.published))
    .map((c) => {
      const title = pickLocalizedText(c.title, lang, config.default_locale);
      const country = c.country ? getCountryName(c.country, lang) : "";
      const sources = c.sources
        .map((s) => `<a href="${escapeHtml(s.url)}">${escapeHtml(s.title || s.url)}</a>`)
        .join(", ");
      return `<li><strong>${escapeHtml(c.published)}</strong> — ${escapeHtml(title)} (${escapeHtml(c.platform)}${country ? `, ${escapeHtml(country)}` : ""}) — ${sources}</li>`;
    })
    .join("\n");

  const claimsHtml = trend.claims
    .map((k) => {
      const claimText = pickLocalizedText(k.text, lang, config.default_locale);
      return `<li>${escapeHtml(claimText)}</li>`;
    })
    .join("\n");

  return `<main class="fs-prerender" data-trend-id="${escapeHtml(trend.id)}">
  <h1>${escapeHtml(name)}</h1>
  <p>${escapeHtml(summary)}</p>
  <p><em>${escapeHtml(strings["story.disclaimer"] ?? config.interpretation)}</em></p>
  <ol>${stepsHtml}</ol>
  ${claimsHtml ? `<h2>${escapeHtml(strings["conflict.title"] ?? "Two versions exist")}</h2><ul>${claimsHtml}</ul>` : ""}
</main>`;
}

function injectHeadAndFallback(
  templateHtml: string,
  options: {
    lang: string;
    title: string;
    description: string;
    canonicalUrl: string;
    jsonLd?: Record<string, unknown>;
    noscriptHtml?: string;
  }
): string {
  let html = templateHtml.replace(
    /<html[^>]*lang="[^"]*"[^>]*>/i,
    `<html lang="${escapeHtml(options.lang)}">`
  );
  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(options.title)}</title>`
  );

  const extraHeadParts = [
    `<meta name="description" content="${escapeHtml(options.description)}" />`,
    `<meta property="og:title" content="${escapeHtml(options.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(options.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(options.canonicalUrl)}" />`,
  ];
  if (options.jsonLd) {
    extraHeadParts.push(
      `<script type="application/ld+json">${JSON.stringify(options.jsonLd)}</script>`
    );
  }
  html = html.replace("</head>", `  ${extraHeadParts.join("\n  ")}\n</head>`);

  if (options.noscriptHtml) {
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root"></div>\n    <noscript>${options.noscriptHtml}</noscript>`
    );
  }
  return html;
}

export interface BuildSiteOptions {
  includeFixtures?: boolean;
  siteUrl?: string;
  copyClientAssets?: boolean;
}

export function buildSiteArtifacts(options?: BuildSiteOptions): {
  trendsCount: number;
  locales: string[];
} {
  const includeFixtures =
    options?.includeFixtures ?? process.env.FIRSTSEEN_FIXTURES === "1";
  const siteUrl = options?.siteUrl ?? process.env.SITE_URL ?? "http://localhost:3000/";
  const copyClientAssets = options?.copyClientAssets ?? true;

  const config = loadConfig();
  const locales = discoverLocales();
  const rawFiles = loadRawTrendFiles({ includeFixtures });

  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  if (!validated.valid) {
    const details = validated.issues
      .map((i) => `[${i.code}] ${i.file ?? ""}:${i.path} ${i.message}`)
      .join("\n");
    throw new Error(`Archive validation failed:\n${details}`);
  }

  const trends = validated.trends;

  fs.mkdirSync(SITE_DIR, { recursive: true });
  const dataOutDir = path.join(SITE_DIR, "data");
  fs.mkdirSync(dataOutDir, { recursive: true });

  // Clean stale per-trend JSONs
  for (const entry of fs.readdirSync(dataOutDir)) {
    if (entry.endsWith(".json")) {
      fs.unlinkSync(path.join(dataOutDir, entry));
    }
  }

  const indexPayload = buildIndex(trends, locales, config);
  fs.writeFileSync(
    path.join(dataOutDir, "index.json"),
    JSON.stringify(indexPayload, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(dataOutDir, "config.json"),
    JSON.stringify(config, null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(dataOutDir, "schema.json"),
    JSON.stringify(exportTrendJsonSchema(), null, 2),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(dataOutDir, "cypher-seed.json"),
    JSON.stringify(buildSeedStatements(trends, config), null, 2),
    "utf-8"
  );

  for (const trend of trends) {
    const trendPayload = buildTrendJson(trend, trends, config);
    fs.writeFileSync(
      path.join(dataOutDir, `${trend.id}.json`),
      JSON.stringify(trendPayload, null, 2),
      "utf-8"
    );
  }

  fs.writeFileSync(
    path.join(SITE_DIR, "llms.txt"),
    buildLlmsTxt(trends, config, siteUrl),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(SITE_DIR, "sitemap.xml"),
    buildSitemapXml(trends, locales, siteUrl),
    "utf-8"
  );
  fs.writeFileSync(
    path.join(SITE_DIR, "robots.txt"),
    buildRobotsTxt(siteUrl),
    "utf-8"
  );

  // If Vite client bundle exists, copy assets and emit pre-rendered HTML per locale/trend
  const clientIndexPath = path.join(DIST_CLIENT_DIR, "index.html");
  if (copyClientAssets && fs.existsSync(clientIndexPath)) {
    const clientAssetsDir = path.join(DIST_CLIENT_DIR, "assets");
    if (fs.existsSync(clientAssetsDir)) {
      fs.cpSync(clientAssetsDir, path.join(SITE_DIR, "assets"), {
        recursive: true,
        force: true,
      });
    }

    const templateHtml = fs.readFileSync(clientIndexPath, "utf-8");
    const base = siteUrl.replace(/\/+$/, "");

    // Root redirect HTML
    const defaultRedirectHtml = `<!doctype html>
<html lang="${config.default_locale}">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="refresh" content="0; url=/${config.default_locale}/" />
  <title>First Seen</title>
</head>
<body><a href="/${config.default_locale}/">First Seen</a></body>
</html>`;
    fs.writeFileSync(path.join(SITE_DIR, "index.html"), defaultRedirectHtml, "utf-8");

    for (const lang of locales) {
      const strings = loadLocale(lang, config.default_locale);
      const langDir = path.join(SITE_DIR, lang);
      fs.mkdirSync(langDir, { recursive: true });
      fs.writeFileSync(
        path.join(langDir, "index.html"),
        injectHeadAndFallback(templateHtml, {
          lang,
          title: `${strings["app.name"] ?? "First Seen"} — ${strings["home.title"] ?? ""}`,
          description: strings["home.subtitle"] ?? config.interpretation,
          canonicalUrl: `${base}/${lang}/`,
        }),
        "utf-8"
      );

      const contributeDir = path.join(langDir, "contribute");
      fs.mkdirSync(contributeDir, { recursive: true });
      fs.writeFileSync(
        path.join(contributeDir, "index.html"),
        injectHeadAndFallback(templateHtml, {
          lang,
          title: `${strings["contribute.title"] ?? "Contribute"} — ${strings["app.name"] ?? "First Seen"}`,
          description: strings["contribute.subtitle"] ?? config.interpretation,
          canonicalUrl: `${base}/${lang}/contribute/`,
        }),
        "utf-8"
      );

      const trendRootDir = path.join(langDir, "trend");
      fs.rmSync(trendRootDir, { recursive: true, force: true });

      for (const trend of trends) {
        const trendDir = path.join(trendRootDir, trend.id);
        fs.mkdirSync(trendDir, { recursive: true });
        const name = pickLocalizedText(trend.names, lang, config.default_locale);
        const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
        const jsonLd = buildClaimReviewJsonLd(trend, lang, config, siteUrl);
        fs.writeFileSync(
          path.join(trendDir, "index.html"),
          injectHeadAndFallback(templateHtml, {
            lang,
            title: `${name} — ${strings["app.name"] ?? "First Seen"}`,
            description: summary,
            canonicalUrl: `${base}/${lang}/trend/${trend.id}/`,
            jsonLd,
            noscriptHtml: buildStoryNoscriptHtml(trend, lang, config, strings),
          }),
          "utf-8"
        );
      }
    }
  }

  return { trendsCount: trends.length, locales };
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  const args = new Set(process.argv.slice(2));
  const includeFixtures =
    args.has("--include-fixtures") || process.env.FIRSTSEEN_FIXTURES === "1";
  const result = buildSiteArtifacts({ includeFixtures });
  console.log(
    `Built static/AI archive artifacts in site/: ${result.trendsCount} trend(s), locales [${result.locales.join(", ")}].`
  );
}
