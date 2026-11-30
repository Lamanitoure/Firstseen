import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/core/config";
import { loadRawTrendFiles } from "../src/core/loader";
import { ReferenceBackend } from "../src/core/reference";
import { validateTrendsCollection } from "../src/core/validator";
import { RelateBackend } from "../src/graph/queries";
import type { Trend } from "../src/schema/trend.schema";

const config = loadConfig();

test("RelateBackend and ReferenceBackend match 100% across all 6 rules", () => {
  const rawFiles = loadRawTrendFiles({ includeFixtures: true });
  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  assert.equal(validated.valid, true);

  // Add a second synthetic trend sharing motif + cross-trend creator ref for related_trends parity
  const companionTrend: Trend = {
    fixture: true,
    id: "companion-groove",
    kind: "sound",
    names: { en: "Companion Groove" },
    name_origin_locale: "en",
    aliases: [],
    motifs: ["sound:demo-groove-118"],
    summary: { en: "Sound clip sharing the demo groove motif." },
    creators: [
      {
        id: "p1",
        ref: "creator:demo-one",
        display: "Creator One",
      },
    ],
    contents: [
      {
        id: "c1",
        title: { en: "Companion beat upload" },
        platform: "tiktok",
        account: "@demo_one",
        creator: "p1",
        published: "2024-02-15",
        date_precision: "day",
        country: "CI",
        country_meaning: "documented_in",
        url: "https://example.com/tiktok/demo_one/companion",
        availability: "available",
        derives_from: [],
        certainty: "documented",
        sources: [
          {
            url: "https://example.com/articles/companion-groove",
            kind: "press",
            retrieved: "2026-11-23",
          },
        ],
      },
    ],
    claims: [],
  };

  const trends = [...validated.trends, companionTrend];
  const ref = new ReferenceBackend(trends, config);
  const relate = RelateBackend.fromTrends(trends, config);

  try {
    // 1. first_seen
    assert.deepEqual(relate.firstSeen("demo-dance"), ref.firstSeen("demo-dance"));
    assert.deepEqual(relate.firstSeen("missing"), ref.firstSeen("missing"));

    // 2. path_to_country
    for (const country of ["CI", "FR", "NG", "JP"]) {
      assert.deepEqual(
        relate.pathToCountry("demo-dance", country),
        ref.pathToCountry("demo-dance", country),
        `path_to_country mismatch for ${country}`
      );
    }

    // 3. lineage_confidence
    for (const country of ["CI", "FR", "NG", "JP"]) {
      assert.deepEqual(
        relate.lineageConfidence("demo-dance", country),
        ref.lineageConfidence("demo-dance", country),
        `lineage_confidence mismatch for ${country}`
      );
    }

    // 4. conflicting_claims
    assert.deepEqual(
      relate.conflictingClaims("demo-dance"),
      ref.conflictingClaims("demo-dance")
    );

    // 5. platform_bridges
    assert.deepEqual(
      relate.platformBridges("demo-dance"),
      ref.platformBridges("demo-dance")
    );

    // 6. related_trends
    assert.deepEqual(
      relate.relatedTrends("demo-dance"),
      ref.relatedTrends("demo-dance")
    );
    assert.deepEqual(
      relate.relatedTrends("companion-groove"),
      ref.relatedTrends("companion-groove")
    );
  } finally {
    relate.close();
  }
});
