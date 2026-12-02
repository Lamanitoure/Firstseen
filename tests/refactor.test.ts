import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/core/config";
import { buildIndex, buildTrendJson } from "../src/core/export";
import { getLocaleDirection, negotiateLocale } from "../src/core/iso";
import { loadRawTrendFiles } from "../src/core/loader";
import { resolveMediaVisualUrl } from "../src/core/mediaVisual";
import {
  resolvePlatformEmbedUrl,
  resolvePlatformThumbnailUrl,
} from "../src/core/normalize";
import { validateTrendObject, validateTrendsCollection } from "../src/core/validator";
import { buildDeterministicCypherScript } from "../src/graph/builder";
import { RelateBackend, loadRuleManifest } from "../src/graph/queries";
import {
  buildWorldProjection,
  projectIsoCountry,
  resolveAlpha2FromNumeric,
} from "../src/web/utils/worldGeo";
import {
  buildRoutePath,
  FALLBACK_DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  parsePathname,
  readStoredLocale,
  resolveEffectiveLocale,
  type StorageLike,
  writeStoredLocale,
} from "../src/web/utils/localePreference";

const config = loadConfig();

test("resolvePlatformEmbedUrl derives privacy-enhanced embed URLs from config.yaml", () => {
  assert.equal(
    resolvePlatformEmbedUrl(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "youtube",
      config.platforms
    ),
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
  );
  assert.equal(
    resolvePlatformEmbedUrl(
      "https://youtu.be/dQw4w9WgXcQ",
      "youtube",
      config.platforms
    ),
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
  );
  assert.equal(
    resolvePlatformEmbedUrl(
      "https://www.tiktok.com/@creator/video/123456",
      "tiktok",
      config.platforms
    ),
    null
  );
  assert.equal(resolvePlatformEmbedUrl("not a url", "youtube", config.platforms), null);
});

test("media visuals default to declared platform thumbnails and honor illustration choices", () => {
  const sourceUrl = "https://youtu.be/dQw4w9WgXcQ";
  assert.equal(
    resolvePlatformThumbnailUrl(sourceUrl, "youtube", config.platforms),
    "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
  );
  assert.equal(
    resolvePlatformThumbnailUrl(
      "https://www.tiktok.com/@creator/video/123456",
      "tiktok",
      config.platforms
    ),
    null
  );

  assert.equal(
    resolveMediaVisualUrl(
      {
        type: "embed",
        visual: {
          preferred: "platform_thumbnail",
          platform_thumbnail_url: "https://cdn.example/platform.jpg",
          illustration_url: "https://cdn.example/illustration.jpg",
        },
      },
      sourceUrl,
      "youtube",
      config.platforms
    ),
    "https://cdn.example/platform.jpg"
  );
  assert.equal(
    resolveMediaVisualUrl(
      {
        type: "image",
        visual: {
          preferred: "illustration",
          platform_thumbnail_url: "https://cdn.example/platform.jpg",
          illustration_url: "https://cdn.example/illustration.jpg",
        },
      },
      sourceUrl,
      "youtube",
      config.platforms
    ),
    "https://cdn.example/illustration.jpg"
  );
});

test("worldGeo projects standard ISO countries without hardcoded centroids", () => {
  assert.equal(resolveAlpha2FromNumeric("250"), "FR");
  assert.equal(resolveAlpha2FromNumeric("840"), "US");

  const world = buildWorldProjection(760, 380);
  assert.ok(world.countries.length > 140);
  assert.equal(
    world.countries.some((c) => c.id.padStart(3, "0") === "010"),
    false
  );

  for (const code of ["FR", "NG", "ZA", "US", "NZ", "JP"]) {
    const pt = projectIsoCountry(code, 760, 380);
    assert.ok(pt, `Expected projected coordinates for ${code}`);
    assert.ok(Number.isFinite(pt[0]) && pt[0] >= 0 && pt[0] <= 760);
    assert.ok(Number.isFinite(pt[1]) && pt[1] >= 0 && pt[1] <= 380);
  }
  assert.equal(projectIsoCountry("XX", 760, 380), null);
});

test("RelateBackend powers exports and loadRuleManifest exposes all rules", () => {
  const rawFiles = loadRawTrendFiles({ includeFixtures: true });
  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  assert.equal(validated.valid, true);

  const backend = RelateBackend.fromTrends(validated.trends, config);
  try {
    const index = buildIndex(validated.trends, ["en", "fr"], config, backend);
    assert.equal(index.schema_version, config.schema_version);
    assert.ok(index.trends.length >= 4);

    const demo = validated.trends.find((t) => t.id === "demo-dance");
    assert.ok(demo);
    const payload = buildTrendJson(demo, config, backend);
    assert.equal(payload.meta.schema_version, config.schema_version);
    assert.equal(payload.first_seen?.id, "c1");
  } finally {
    backend.close();
  }

  const manifest = loadRuleManifest(config);
  assert.equal(manifest.max_derivation_depth, config.max_derivation_depth);
  const ruleIds = new Set(manifest.rules.map((r) => r.id));
  for (const expected of [
    "first_seen",
    "path_to_country",
    "lineage_confidence",
    "conflicting_claims",
    "platform_bridges",
    "related_trends",
    "global_connections",
    "global_creators",
  ]) {
    assert.ok(ruleIds.has(expected as typeof manifest.rules[number]["id"]));
  }

  const cypherSeed = buildDeterministicCypherScript(validated.trends, config);
  assert.ok(cypherSeed.includes("CREATE (:Trend"));
  assert.ok(cypherSeed.includes("demo-dance"));
});

test("validateTrendObject attaches structured template params for localized UI errors", () => {
  const res = validateTrendObject(
    {
      id: "test-params",
      kind: "unknown_kind",
      names: { en: "Placeholder name" },
      name_origin_locale: "en",
      aliases: [],
      motifs: [],
      summary: {},
      creators: [{ id: "p1", display: "Creator" }],
      contents: [
        {
          id: "c1",
          title: {},
          platform: "tiktok",
          account: "@one",
          creator: "p1",
          published: "2024-02-01",
          date_precision: "day",
          country: "US",
          country_meaning: "documented_in",
          url: "https://www.tiktok.com/@one/video/1",
          availability: "available",
          derives_from: [],
          certainty: "documented",
          sources: [{ url: "https://example.com/a", retrieved: "2026-11-23" }],
        },
        {
          id: "c2",
          title: { en: "Step 2" },
          platform: "youtube",
          account: "@two",
          creator: "p1",
          published: "2024-01-01",
          date_precision: "day",
          country: "FR",
          country_meaning: "documented_in",
          url: "https://www.youtube.com/watch?v=abc123",
          availability: "available",
          derives_from: [{ id: "c1", type: "copy" }],
          certainty: "documented",
          sources: [{ url: "https://example.com/b", retrieved: "2026-11-23" }],
        },
      ],
      claims: [],
    },
    config
  );

  assert.equal(res.valid, false);
  const v02 = res.issues.find((i) => i.code === "V02");
  assert.equal(v02?.params?.value, "unknown_kind");
  const v03 = res.issues.find((i) => i.code === "V03");
  assert.equal(v03?.params?.locale, config.default_locale);
  const v12 = res.issues.find((i) => i.code === "V12");
  assert.equal(v12?.params?.child, "c2");
  assert.equal(v12?.params?.parent, "c1");
  const v16 = res.issues.find((i) => i.code === "V16");
  assert.equal(v16?.params?.creator, "p1");
  assert.equal(v16?.params?.count, 2);
});

test("negotiateLocale matches device preferred languages and Accept-Language headers", () => {
  assert.equal(negotiateLocale(["fr-FR", "en-US"], ["en", "fr"], "en"), "fr");
  assert.equal(negotiateLocale(["en-GB", "fr-FR"], ["en", "fr"], "en"), "en");
  assert.equal(negotiateLocale(["es-ES"], ["en", "fr"], "en"), "en");
  assert.equal(negotiateLocale("fr-CA,fr;q=0.9,en;q=0.8", ["en", "fr"], "en"), "fr");
  assert.equal(negotiateLocale([], ["en", "fr"], "en"), "en");
});

test("localePreference defaults to English, honors stored overrides, and preserves deep links", () => {
  assert.equal(FALLBACK_DEFAULT_LOCALE, "en");

  const backing = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (k) => backing.get(k) ?? null,
    setItem: (k, v) => {
      backing.set(k, v);
    },
    removeItem: (k) => {
      backing.delete(k);
    },
  };

  const localesWithArFirst = ["ar", "en", "es", "fr", "ja", "pt"];

  // Defaults to English when no preference or URL locale is present, even when ar sorts first
  assert.equal(readStoredLocale(localesWithArFirst, storage), null);
  assert.equal(
    resolveEffectiveLocale({
      availableLocales: localesWithArFirst,
      defaultLocale: FALLBACK_DEFAULT_LOCALE,
    }),
    "en"
  );
  assert.equal(
    parsePathname("/", localesWithArFirst, "en", {
      storedLocale: readStoredLocale(localesWithArFirst, storage),
    }).route.lang,
    "en"
  );

  // User selection persists across visits to root
  writeStoredLocale("fr", localesWithArFirst, storage);
  assert.equal(backing.get(LOCALE_STORAGE_KEY), "fr");
  assert.equal(
    parsePathname("/", localesWithArFirst, "en", {
      storedLocale: readStoredLocale(localesWithArFirst, storage),
    }).route.lang,
    "fr"
  );

  // Explicit URL locale still wins for deep links
  const explicitParsed = parsePathname("/ar/trend/renegade-dance/", localesWithArFirst, "en", {
    storedLocale: readStoredLocale(localesWithArFirst, storage),
  });
  assert.equal(explicitParsed.hasExplicitLocale, true);
  assert.equal(explicitParsed.route.lang, "ar");
  assert.equal(buildRoutePath(explicitParsed.route), "/ar/trend/renegade-dance/");

  const analysisParsed = parsePathname(
    "/fr/trend/renegade-dance/analysis/",
    localesWithArFirst,
    "en"
  );
  assert.deepEqual(analysisParsed.route, {
    view: "trend-analysis",
    lang: "fr",
    trendId: "renegade-dance",
  });
  assert.equal(
    buildRoutePath(analysisParsed.route),
    "/fr/trend/renegade-dance/analysis/"
  );

  const contributeParsed = parsePathname("/fr/contribute/", localesWithArFirst, "en");
  assert.deepEqual(contributeParsed.route, {
    view: "contribute",
    lang: "fr",
  });
  assert.equal(
    buildRoutePath({ view: "contribute", lang: "fr", lane: "dossier" }),
    "/fr/contribute/?lane=dossier"
  );

  const submissionStatus = parsePathname(
    "/fr/submission/FS-2026-ABCD/",
    localesWithArFirst,
    "en",
    { hash: "#access=private-token" }
  );
  assert.deepEqual(submissionStatus.route, {
    view: "submission-status",
    lang: "fr",
    trackingId: "FS-2026-ABCD",
    accessToken: "private-token",
  });
  assert.equal(
    buildRoutePath(submissionStatus.route),
    "/fr/submission/FS-2026-ABCD/#access=private-token"
  );

  const legacyStatus = parsePathname(
    "/fr/submission/FS-2026-ABCD/",
    localesWithArFirst,
    "en",
    { search: "?access=legacy-private-token" }
  );
  assert.equal(legacyStatus.route.view, "submission-status");
  assert.equal(
    legacyStatus.route.view === "submission-status"
      ? legacyStatus.route.accessToken
      : undefined,
    "legacy-private-token"
  );
});

test("getLocaleDirection detects RTL for Arabic and LTR for other locales", () => {
  assert.equal(getLocaleDirection("ar"), "rtl");
  assert.equal(getLocaleDirection("ar-EG"), "rtl");
  assert.equal(getLocaleDirection("en"), "ltr");
  assert.equal(getLocaleDirection("fr"), "ltr");
  assert.equal(getLocaleDirection("ja"), "ltr");
});
