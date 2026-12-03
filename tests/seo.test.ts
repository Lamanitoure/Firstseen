import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { loadConfig, ROOT } from "../src/core/config";
import {
  buildClaimReviewJsonLd,
  buildRobotsTxt,
  buildSitemapXml,
} from "../src/core/export";
import {
  buildHomeJsonLd,
  buildLocalizedAlternates,
  injectHeadMetadata,
  resolveRobotsHeaderForPath,
} from "../src/core/seo";
import { loadRawTrendFiles } from "../src/core/loader";
import { validateTrendsCollection } from "../src/core/validator";

const config = loadConfig();

test("injectHeadMetadata replaces template tags without duplicates and adds hreflang, OpenGraph, and Twitter cards", () => {
  const baseHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  const alternates = buildLocalizedAlternates(
    "https://firstseen.example",
    ["en", "fr", "ar"],
    "en",
    (l) => `/${l}/trend/renegade-dance/`
  );

  const rendered = injectHeadMetadata(baseHtml, {
    lang: "fr",
    siteName: "First Seen",
    ogType: "article",
    title: "Renegade Dance — First Seen",
    description: "Chronologie vérifiée de la danse Renegade.",
    canonicalUrl: "https://firstseen.example/fr/trend/renegade-dance/",
    imageUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    alternates,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Test </script><script>alert(1)</script>",
    },
  });

  assert.match(rendered, /<html lang="fr" dir="ltr">/);
  assert.equal(rendered.match(/<title>/g)?.length, 1);
  assert.equal(rendered.match(/name="description"/g)?.length, 1);
  assert.equal(rendered.match(/property="og:title"/g)?.length, 1);
  assert.equal(rendered.match(/property="og:description"/g)?.length, 1);
  assert.equal(rendered.match(/name="twitter:card"/g)?.length, 1);
  assert.equal(rendered.match(/rel="canonical"/g)?.length, 1);

  assert.ok(rendered.includes('content="Renegade Dance — First Seen"'));
  assert.ok(rendered.includes('property="og:type" content="article"'));
  assert.ok(
    rendered.includes(
      'property="og:image" content="https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"'
    )
  );
  assert.ok(rendered.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(
    rendered.includes(
      '<link rel="alternate" hreflang="x-default" href="https://firstseen.example/en/trend/renegade-dance/" />'
    )
  );
  assert.ok(rendered.includes("\\u003c/script>"));
});

test("injectHeadMetadata omits hreflang on noindex analysis pages and ignores non-HTTPS images", () => {
  const baseHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  const rendered = injectHeadMetadata(baseHtml, {
    lang: "ar",
    title: "Analysis — First Seen",
    description: "Graph view",
    canonicalUrl: "https://firstseen.example/ar/trend/demo/",
    imageUrl: "javascript:alert(1)",
    robots: "noindex,follow",
    alternates: buildLocalizedAlternates(
      "https://firstseen.example",
      ["en", "ar"],
      "en",
      (l) => `/${l}/trend/demo/analysis/`
    ),
  });

  assert.match(rendered, /<html lang="ar" dir="rtl">/);
  assert.ok(rendered.includes('<meta name="robots" content="noindex,follow" />'));
  assert.equal(rendered.includes('rel="alternate"'), false);
  assert.equal(rendered.includes("javascript:"), false);
  assert.ok(rendered.includes('name="twitter:card" content="summary"'));
});

test("buildSitemapXml, buildRobotsTxt, buildHomeJsonLd, and resolveRobotsHeaderForPath cover public and private routes", () => {
  const raw = loadRawTrendFiles({ includeFixtures: false });
  const validated = validateTrendsCollection(
    raw.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  assert.equal(validated.valid, true);

  const sitemap = buildSitemapXml(
    validated.trends.slice(0, 2),
    ["en", "fr"],
    "https://firstseen.example/",
    "en"
  );
  assert.ok(sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
  assert.ok(
    sitemap.includes(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://firstseen.example/en/" />'
    )
  );
  assert.equal(sitemap.includes("/analysis/"), false);
  assert.equal(sitemap.includes("/moderation/"), false);

  const robots = buildRobotsTxt("https://firstseen.example/");
  assert.ok(robots.includes("Disallow: /api/"));
  assert.ok(robots.includes("Disallow: /*/moderation/"));
  assert.ok(robots.includes("Disallow: /*/submission/"));
  assert.ok(robots.includes("Disallow: /*/signal/"));
  assert.ok(robots.includes("Sitemap: https://firstseen.example/sitemap.xml"));

  const homeLd = buildHomeJsonLd({
    siteUrl: "https://firstseen.example/",
    lang: "en",
    appName: "First Seen",
    description: "Archive",
    license: config.license,
  });
  assert.equal(homeLd["@context"], "https://schema.org");

  const claimLd = buildClaimReviewJsonLd(
    validated.trends[0]!,
    "en",
    config,
    "https://firstseen.example/",
    { imageUrl: "https://cdn.example/thumb.jpg" }
  );
  const webPage = (claimLd["@graph"] as Array<Record<string, unknown>>)[0]!;
  assert.equal(webPage.primaryImageOfPage, "https://cdn.example/thumb.jpg");

  assert.equal(resolveRobotsHeaderForPath("/api/health"), "noindex, nofollow");
  assert.equal(resolveRobotsHeaderForPath("/en/moderation/"), "noindex, nofollow");
  assert.equal(
    resolveRobotsHeaderForPath("/fr/submission/FS-2026-ABCD/"),
    "noindex, nofollow"
  );
  assert.equal(
    resolveRobotsHeaderForPath("/en/signal/SIG-2026-ABCD/"),
    "noindex, nofollow"
  );
  assert.equal(
    resolveRobotsHeaderForPath("/en/trend/renegade-dance/analysis/"),
    "noindex, follow"
  );
  assert.equal(resolveRobotsHeaderForPath("/en/trend/renegade-dance/"), null);
  assert.equal(resolveRobotsHeaderForPath("/en/"), null);
});
