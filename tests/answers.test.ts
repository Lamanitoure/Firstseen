import assert from "node:assert/strict";
import test from "node:test";
import {
  findOrigin,
  pathBetween,
  relatedTrendsAnswer,
} from "../src/core/answers";
import { loadConfig } from "../src/core/config";
import { loadRawTrendFiles } from "../src/core/loader";
import { validateTrendsCollection } from "../src/core/validator";
import { RelateBackend } from "../src/graph/queries";

const config = loadConfig();

test("answers service handles documented, alias, canonical URL, and honest unknown states", () => {
  const rawFiles = loadRawTrendFiles({ includeFixtures: true });
  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  assert.equal(validated.valid, true);

  const trends = validated.trends;
  const backend = RelateBackend.fromTrends(trends, config);

  try {
    // By alias
    const byAlias = findOrigin("Demo Step", trends, backend, config, { lang: "en" });
    assert.equal(byAlias.status, "documented");
    assert.equal(byAlias.first_seen?.id, "c1");
    assert.equal(byAlias.interpretation, config.interpretation);
    assert.ok(byAlias.conflicting_claims.length > 0);

    // By canonical YouTube shortlink
    const byUrl = findOrigin("https://youtu.be/demo4?t=5", trends, backend, config, {
      lang: "fr",
    });
    assert.equal(byUrl.status, "documented");
    assert.equal(byUrl.trend?.id, "demo-dance");

    const trendsWithFrenchOriginalName = trends.map((trend) =>
      trend.id === "demo-dance"
        ? {
            ...trend,
            names: { en: "Demo Dance (translated)", fr: "Danse démo originale" },
            name_origin_locale: "fr",
          }
        : trend
    );
    const originalName = findOrigin(
      "Demo Dance (translated)",
      trendsWithFrenchOriginalName,
      backend,
      config,
      { lang: "en" }
    );
    assert.equal(originalName.trend?.name, "Danse démo originale");

    // Unknown trend returns explicit not_documented
    const unknown = findOrigin("never-seen-trend-xyz", trends, backend, config);
    assert.equal(unknown.status, "not_documented");
    assert.equal(unknown.first_seen, null);
    assert.equal(unknown.interpretation, config.interpretation);

    // Path between to NG returns full chronological chain + lineage confidence
    const pathNg = pathBetween("Demo Dance", "NG", trends, backend, config, {
      lang: "en",
    });
    assert.equal(pathNg.status, "documented");
    assert.deepEqual(
      pathNg.chain.map((step) => step.id),
      ["c1", "c2", "c3", "c4"]
    );
    assert.equal(pathNg.lineage_confidence?.weakest_certainty, "probable");

    // Missing country returns explicit not_documented_in_country
    const pathJp = pathBetween("Demo Dance", "JP", trends, backend, config);
    assert.equal(pathJp.status, "not_documented_in_country");
    assert.equal(pathJp.chain.length, 0);

    // Related trends for unknown trend returns not_documented
    const relatedMissing = relatedTrendsAnswer("unknown", trends, backend, config);
    assert.equal(relatedMissing.status, "not_documented");
  } finally {
    backend.close();
  }
});
