import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/core/config";
import { loadRawTrendFiles } from "../src/core/loader";
import { validateTrendObject, validateTrendsCollection } from "../src/core/validator";
import { exportConfigJsonSchema, exportTrendJsonSchema } from "../src/schema/index";

const config = loadConfig();

function makeBaseTrend() {
  return {
    id: "sample-trend",
    kind: "dance",
    names: { en: "Sample Trend" },
    name_origin_locale: "en",
    aliases: ["Sample Step"],
    motifs: ["sound:test-loop"],
    summary: { en: "A sample documented trend." },
    creators: [{ id: "p1", display: "Alice" }],
    contents: [
      {
        id: "c1",
        title: { en: "First upload" },
        platform: "tiktok",
        account: "@alice",
        creator: "p1",
        published: "2024-02-10",
        date_precision: "day",
        country: "SN",
        country_meaning: "documented_in",
        url: "https://www.tiktok.com/@alice/video/111",
        availability: "available",
        derives_from: [],
        certainty: "documented",
        sources: [
          {
            url: "https://example.com/source-1",
            kind: "press",
            retrieved: "2026-11-26",
          },
        ],
      },
    ],
    claims: [],
  };
}

test("demo-dance fixture validates cleanly with zero issues", () => {
  const files = loadRawTrendFiles({ includeFixtures: true });
  assert.ok(files.length >= 1);
  const res = validateTrendsCollection(
    files.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  assert.equal(res.valid, true, JSON.stringify(res.issues));
});

test("JSON Schema exports derive directly from Zod", () => {
  const trendSchema = exportTrendJsonSchema();
  const configSchema = exportConfigJsonSchema();
  assert.equal(typeof trendSchema, "object");
  assert.equal(typeof configSchema, "object");
  assert.ok("properties" in trendSchema);
  assert.ok("properties" in configSchema);
});

test("a trend declares the locale of its original name", () => {
  const missingOrigin = makeBaseTrend();
  delete (missingOrigin as Record<string, unknown>).name_origin_locale;
  assert.equal(validateTrendObject(missingOrigin, config).valid, false);

  const unresolvedOrigin = makeBaseTrend();
  unresolvedOrigin.name_origin_locale = "fr";
  const result = validateTrendObject(unresolvedOrigin, config);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some((issue) => issue.path === "name_origin_locale")
  );
});

test("an illustration preference requires an explicit HTTPS illustration URL", () => {
  const missingIllustration = makeBaseTrend();
  (missingIllustration.contents[0] as Record<string, unknown>).media = {
    type: "image",
    visual: { preferred: "illustration" },
  };
  assert.equal(validateTrendObject(missingIllustration, config).valid, false);

  const approvedIllustration = makeBaseTrend();
  (approvedIllustration.contents[0] as Record<string, unknown>).media = {
    type: "image",
    visual: {
      preferred: "illustration",
      illustration_url: "https://assets.example/illustration.jpg",
    },
  };
  assert.equal(validateTrendObject(approvedIllustration, config).valid, true);
});

test("V08 rejects invalid ISO 3166-1 country codes and missing country_meaning", () => {
  const badCountry = makeBaseTrend();
  badCountry.contents[0].country = "XX";
  const r1 = validateTrendObject(badCountry, config);
  assert.equal(r1.valid, false);
  assert.ok(r1.issues.some((i) => i.code === "V08"));

  const missingMeaning = makeBaseTrend();
  (missingMeaning.contents[0] as Record<string, unknown>).country_meaning = null;
  const r2 = validateTrendObject(missingMeaning, config);
  assert.equal(r2.valid, false);
  assert.ok(r2.issues.some((i) => i.code === "V08"));
});

test("V12 rejects derived content published before parent", () => {
  const t = makeBaseTrend();
  t.contents.push({
    ...t.contents[0],
    id: "c2",
    published: "2024-02-01",
    url: "https://www.tiktok.com/@alice/video/222",
    derives_from: [{ id: "c1", type: "remix" }] as never,
  });
  const res = validateTrendObject(t, config);
  assert.equal(res.valid, false);
  assert.ok(res.issues.some((i) => i.code === "V12"));
});

test("V13 detects cycle in derives_from DAG", () => {
  const t = makeBaseTrend();
  t.contents.push({
    ...t.contents[0],
    id: "c2",
    published: "2024-02-10",
    url: "https://www.tiktok.com/@alice/video/222",
    derives_from: [{ id: "c1", type: "copy" }] as never,
  });
  t.contents[0].derives_from = [{ id: "c2", type: "copy" }] as never;
  const res = validateTrendObject(t, config);
  assert.equal(res.valid, false);
  assert.ok(res.issues.some((i) => i.code === "V13"));
});

test("V16 requires identity_source when one creator owns multiple accounts", () => {
  const t = makeBaseTrend();
  t.contents.push({
    ...t.contents[0],
    id: "c2",
    platform: "instagram",
    account: "@alice_ig",
    published: "2024-02-12",
    url: "https://www.instagram.com/reel/abc",
  });
  const withoutSource = validateTrendObject(t, config);
  assert.equal(withoutSource.valid, false);
  assert.ok(withoutSource.issues.some((i) => i.code === "V16"));

  (t.creators[0] as Record<string, unknown>).identity_source =
    "https://example.com/alice-bio";
  const withSource = validateTrendObject(t, config);
  assert.equal(withSource.valid, true, JSON.stringify(withSource.issues));
});

test("V18 rejects duplicate canonical URL across different trends", () => {
  const t1 = makeBaseTrend();
  const t2 = makeBaseTrend();
  t2.id = "other-trend";
  t2.contents[0].url = "https://tiktok.com/@alice/video/111?utm_source=copy";
  const res = validateTrendsCollection(
    [
      { fileName: "t1.yaml", data: t1 },
      { fileName: "t2.yaml", data: t2 },
    ],
    config
  );
  assert.equal(res.valid, false);
  assert.ok(res.issues.some((i) => i.code === "V18"));
});
