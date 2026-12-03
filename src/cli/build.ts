import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exportTrendJsonSchema } from "../schema/index";
import {
  discoverLocales,
  getLocaleDirection,
  loadConfig,
  loadLocale,
  pickLocalizedText,
  pickOriginalText,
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
import { resolveMediaVisualUrl } from "../core/mediaVisual";
import {
  buildHomeJsonLd,
  buildLocalizedAlternates,
  escapeHtml,
  injectHeadMetadata,
} from "../core/seo";
import { validateTrendsCollection } from "../core/validator";
import {
  buildDeterministicCypherScript,
  buildSeedStatements,
} from "../graph/builder";
import { loadRuleManifest, RelateBackend } from "../graph/queries";

export const SITE_DIR = path.join(ROOT, "site");
export const DIST_CLIENT_DIR = path.join(ROOT, "dist", "client");
export const GRAPH_DIR = path.join(ROOT, "graph");

function tryRebuildNativeRelateFile(cypherScriptPath: string, rlPath: string): boolean {
  try {
    execFileSync("relate", ["--version"], { stdio: "ignore" });
  } catch {
    return false;
  }

  const tempRl = `${rlPath}.tmp`;
  try {
    if (fs.existsSync(tempRl)) fs.unlinkSync(tempRl);
    const scriptContent = fs.readFileSync(cypherScriptPath, "utf-8");
    execFileSync("relate", [tempRl], {
      input: scriptContent,
      stdio: ["pipe", "ignore", "ignore"],
    });
    if (fs.existsSync(tempRl)) {
      fs.renameSync(tempRl, rlPath);
      return true;
    }
    return false;
  } catch {
    if (fs.existsSync(tempRl)) fs.unlinkSync(tempRl);
    return false;
  }
}

export interface BuildSiteOptions {
  includeFixtures?: boolean;
  siteUrl?: string;
  copyClientAssets?: boolean;
  writeGraphSeed?: boolean;
}

export function buildSiteArtifacts(options?: BuildSiteOptions): {
  trendsCount: number;
  locales: string[];
  nativeRlUpdated: boolean;
} {
  const includeFixtures =
    options?.includeFixtures ?? process.env.FIRSTSEEN_FIXTURES === "1";
  const siteUrl =
    options?.siteUrl?.trim() ||
    process.env.SITE_URL?.trim() ||
    "http://localhost:3000/";
  const copyClientAssets = options?.copyClientAssets ?? true;
  const writeGraphSeed = options?.writeGraphSeed ?? true;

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
  const backend = RelateBackend.fromTrends(trends, config);
  let nativeRlUpdated = false;

  try {
    fs.mkdirSync(SITE_DIR, { recursive: true });
    const dataOutDir = path.join(SITE_DIR, "data");
    fs.mkdirSync(dataOutDir, { recursive: true });

    // Clean stale per-trend JSONs
    for (const entry of fs.readdirSync(dataOutDir)) {
      if (entry.endsWith(".json")) {
        fs.unlinkSync(path.join(dataOutDir, entry));
      }
    }

    const indexPayload = buildIndex(trends, locales, config, backend);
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
    fs.writeFileSync(
      path.join(dataOutDir, "rules.json"),
      JSON.stringify(loadRuleManifest(config), null, 2),
      "utf-8"
    );

    if (writeGraphSeed) {
      fs.mkdirSync(GRAPH_DIR, { recursive: true });
      const cypherSeedPath = path.join(GRAPH_DIR, "firstseen.cypher");
      fs.writeFileSync(
        cypherSeedPath,
        buildDeterministicCypherScript(trends, config),
        "utf-8"
      );
      nativeRlUpdated = tryRebuildNativeRelateFile(
        cypherSeedPath,
        path.join(GRAPH_DIR, "firstseen.rl")
      );
    }

    for (const trend of trends) {
      const trendPayload = buildTrendJson(trend, config, backend);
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
      buildSitemapXml(trends, locales, siteUrl, config.default_locale),
      "utf-8"
    );
    fs.writeFileSync(
      path.join(SITE_DIR, "robots.txt"),
      buildRobotsTxt(siteUrl),
      "utf-8"
    );

    // If Vite client bundle exists, copy assets and emit pre-rendered HTML per locale/route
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
      const defaultStrings = loadLocale(config.default_locale, config.default_locale);
      const defaultAppName = defaultStrings["app.name"] ?? "First Seen";

      const defaultRedirectHtml = `<!doctype html>
<html lang="${escapeHtml(config.default_locale)}" dir="${getLocaleDirection(config.default_locale)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(defaultAppName)}</title>
  <script>
    (function () {
      var available = ${JSON.stringify(locales)};
      var target = ${JSON.stringify(config.default_locale)};
      try {
        var stored = window.localStorage.getItem("firstseen.locale");
        if (stored && available.indexOf(stored) !== -1) {
          target = stored;
        }
      } catch (e) {}
      window.location.replace("/" + target + "/");
    })();
  </script>
  <noscript><meta http-equiv="refresh" content="0; url=/${escapeHtml(config.default_locale)}/" /></noscript>
</head>
<body><a href="/${escapeHtml(config.default_locale)}/">${escapeHtml(defaultAppName)}</a></body>
</html>`;
      fs.writeFileSync(path.join(SITE_DIR, "index.html"), defaultRedirectHtml, "utf-8");

      const homeAlternates = buildLocalizedAlternates(
        base,
        locales,
        config.default_locale,
        (l) => `/${l}/`
      );
      const graphAlternates = buildLocalizedAlternates(
        base,
        locales,
        config.default_locale,
        (l) => `/${l}/graph/`
      );
      const contributeAlternates = buildLocalizedAlternates(
        base,
        locales,
        config.default_locale,
        (l) => `/${l}/contribute/`
      );

      for (const lang of locales) {
        const strings = loadLocale(lang, config.default_locale);
        const appName = strings["app.name"] ?? defaultAppName;
        const interpretation = strings["policy.interpretation"] ?? config.interpretation;
        const langDir = path.join(SITE_DIR, lang);
        fs.mkdirSync(langDir, { recursive: true });
        const homeDescription = strings["home.subtitle"] ?? interpretation;
        fs.writeFileSync(
          path.join(langDir, "index.html"),
          injectHeadMetadata(templateHtml, {
            lang,
            siteName: appName,
            ogType: "website",
            title: `${appName} — ${strings["home.title"] ?? ""}`,
            description: homeDescription,
            canonicalUrl: `${base}/${lang}/`,
            alternates: homeAlternates,
            jsonLd: buildHomeJsonLd({
              siteUrl,
              lang,
              appName,
              description: homeDescription,
              license: config.license,
            }),
          }),
          "utf-8"
        );

        const graphDir = path.join(langDir, "graph");
        fs.mkdirSync(graphDir, { recursive: true });
        fs.writeFileSync(
          path.join(graphDir, "index.html"),
          injectHeadMetadata(templateHtml, {
            lang,
            siteName: appName,
            ogType: "website",
            title: `${strings["global_graph.title"] ?? "Connected Graph"} — ${appName}`,
            description: strings["global_graph.subtitle"] ?? interpretation,
            canonicalUrl: `${base}/${lang}/graph/`,
            alternates: graphAlternates,
          }),
          "utf-8"
        );

        const contributeDir = path.join(langDir, "contribute");
        fs.mkdirSync(contributeDir, { recursive: true });
        fs.writeFileSync(
          path.join(contributeDir, "index.html"),
          injectHeadMetadata(templateHtml, {
            lang,
            siteName: appName,
            ogType: "website",
            title: `${strings["contribute.title"] ?? "Contribute"} — ${appName}`,
            description: strings["contribute.subtitle"] ?? interpretation,
            canonicalUrl: `${base}/${lang}/contribute/`,
            alternates: contributeAlternates,
          }),
          "utf-8"
        );

        const trendRootDir = path.join(langDir, "trend");
        fs.rmSync(trendRootDir, { recursive: true, force: true });

        for (const trend of trends) {
          const trendDir = path.join(trendRootDir, trend.id);
          fs.mkdirSync(trendDir, { recursive: true });
          const name = pickOriginalText(trend.names, trend.name_origin_locale);
          const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
          const firstSeen = backend.firstSeen(trend.id);
          const imageUrl =
            trend.contents
              .map((content) =>
                resolveMediaVisualUrl(
                  content.media,
                  content.url,
                  content.platform,
                  config.platforms
                )
              )
              .find(Boolean) ?? null;
          const trendAlternates = buildLocalizedAlternates(
            base,
            locales,
            config.default_locale,
            (l) => `/${l}/trend/${trend.id}/`
          );
          const jsonLd = buildClaimReviewJsonLd(trend, lang, config, siteUrl, {
            appName,
            interpretation,
            firstSeenId: firstSeen?.id ?? null,
            imageUrl,
          });
          fs.writeFileSync(
            path.join(trendDir, "index.html"),
            injectHeadMetadata(templateHtml, {
              lang,
              siteName: appName,
              ogType: "article",
              imageUrl,
              title: `${name} — ${appName}`,
              description: summary,
              canonicalUrl: `${base}/${lang}/trend/${trend.id}/`,
              alternates: trendAlternates,
              jsonLd,
            }),
            "utf-8"
          );

          const analysisDir = path.join(trendDir, "analysis");
          fs.mkdirSync(analysisDir, { recursive: true });
          fs.writeFileSync(
            path.join(analysisDir, "index.html"),
            injectHeadMetadata(templateHtml, {
              lang,
              siteName: appName,
              ogType: "website",
              title: `${strings["story.analysis_title"] ?? "Analysis"} · ${name} — ${appName}`,
              description: strings["story.analysis_description"] ?? summary,
              canonicalUrl: `${base}/${lang}/trend/${trend.id}/`,
              robots: "noindex,follow",
            }),
            "utf-8"
          );
        }
      }
    }

    return { trendsCount: trends.length, locales, nativeRlUpdated };
  } finally {
    backend.close();
  }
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
    `Built static/AI archive artifacts in site/: ${result.trendsCount} trend(s), locales [${result.locales.join(", ")}]${result.nativeRlUpdated ? ", updated graph/firstseen.rl" : ""}.`
  );
}
