import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/core/config";
import { buildTrendJson } from "../src/core/export";
import { loadRawTrendFiles } from "../src/core/loader";
import { validateTrendsCollection } from "../src/core/validator";
import { RelateBackend } from "../src/graph/queries";
import {
  ARCHIVE_GRAPH_SCHEMA,
  ReadOnlyCypherError,
  validateReadOnlyCypher,
} from "../src/graph/readOnlyQuery";
import {
  buildEntityPathCypher,
  computeHighlightedEdgeKeys,
  extractEntityPathFromRows,
  filterHubsByKind,
  parseGlobalNodeKey,
} from "../src/web/utils/relateAnalysisPure";
import {
  buildDraftCrossCheckQueries,
  evaluateCrossCheckResponses,
} from "../src/web/utils/relateCrossCheckPure";
import type { GlobalGraphEdge } from "../src/web/utils/relateRuntime";

const config = loadConfig();

test("RelateBackend computes cross-trend hubs and recurring creators across all 14 documented trends", () => {
  const rawFiles = loadRawTrendFiles({ includeFixtures: false });
  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );
  assert.equal(validated.valid, true);
  assert.equal(validated.trends.length, 14);

  const backend = RelateBackend.fromTrends(validated.trends, config);
  try {
    const hubs = backend.crossTrendHubs();
    assert.ok(hubs.length > 10);

    const charli = hubs.find(
      (h) => h.entity_kind === "creator" && h.global_ref === "creator:charli-damelio"
    );
    assert.ok(charli);
    assert.equal(charli.trend_count, 3);
    assert.deepEqual(charli.trend_ids, [
      "renegade-dance",
      "savage-remix-challenge",
      "say-so-dance",
    ]);

    const doja = hubs.find(
      (h) => h.entity_kind === "creator" && h.global_ref === "creator:doja-cat"
    );
    assert.ok(doja);
    assert.equal(doja.trend_count, 2);

    const pandemicMotif = hubs.find(
      (h) =>
        h.entity_kind === "motif" &&
        h.entity_id === "motif:pandemic-era-viral"
    );
    assert.ok(pandemicMotif && pandemicMotif.trend_count >= 7);

    const renegadeRecurring = backend.recurringCreators("renegade-dance");
    assert.equal(renegadeRecurring.length, 1);
    assert.equal(renegadeRecurring[0].global_ref, "creator:charli-damelio");
    assert.deepEqual(renegadeRecurring[0].other_trends, [
      "savage-remix-challenge",
      "say-so-dance",
    ]);

    const renegadeTrend = validated.trends.find(
      (t) => t.id === "renegade-dance"
    );
    assert.ok(renegadeTrend);
    const payload = buildTrendJson(renegadeTrend, config, backend);
    assert.equal(payload.recurring_creators?.length, 1);
  } finally {
    backend.close();
  }
});

test("Relate read-only Cypher guard bounds graph inspection without exposing mutations", () => {
  assert.deepEqual(ARCHIVE_GRAPH_SCHEMA.labels.Trend, ["id", "kind", "name_original"]);
  assert.ok(ARCHIVE_GRAPH_SCHEMA.relationships.includes("(:Content)-[:PART_OF]->(:Trend)"));
  assert.equal(
    validateReadOnlyCypher("MATCH (t:Trend) RETURN t.id AS id ORDER BY id LIMIT 2"),
    "MATCH (t:Trend) RETURN t.id AS id ORDER BY id LIMIT 2"
  );
  assert.throws(
    () => validateReadOnlyCypher("MATCH (t:Trend) RETURN t LIMIT 101"),
    ReadOnlyCypherError
  );
  assert.throws(
    () => validateReadOnlyCypher("MATCH (t:Trend) DELETE t RETURN t LIMIT 1"),
    ReadOnlyCypherError
  );

  const rawFiles = loadRawTrendFiles({ includeFixtures: false });
  const validated = validateTrendsCollection(
    rawFiles.map((file) => ({ fileName: file.fileName, data: file.data })),
    config
  );
  assert.equal(validated.valid, true);
  const backend = RelateBackend.fromTrends(validated.trends, config);
  try {
    const result = backend.executeReadOnlyCypher(
      "MATCH (t:Trend) RETURN t.id AS id ORDER BY id LIMIT 2"
    );
    assert.equal(result.rows.length, 2);
    assert.deepEqual(result.columns, ["id"]);
  } finally {
    backend.close();
  }
});

test("relateAnalysisPure parses node keys with colons, builds Cypher paths, and highlights visual edges", () => {
  assert.deepEqual(parseGlobalNodeKey("Motif:motif:pandemic-era-viral"), {
    kind: "Motif",
    entityId: "motif:pandemic-era-viral",
  });
  assert.deepEqual(parseGlobalNodeKey("Creator:ref:creator:charli-damelio"), {
    kind: "Creator",
    entityId: "ref:creator:charli-damelio",
  });
  assert.equal(parseGlobalNodeKey("Content:renegade-dance:c1"), null);

  const cypher = buildEntityPathCypher(
    "Creator:ref:creator:charli-damelio",
    "Country:KR"
  );
  assert.ok(cypher);
  assert.ok(
    cypher.includes('Creator {uid: "ref:creator:charli-damelio"}')
  );
  assert.ok(cypher.includes('Country {code: "KR"}'));
  assert.ok(cypher.includes("coalesce(n.uid, n.id, n.code, \"\")"));

  const edges: GlobalGraphEdge[] = [
    {
      key: "e1",
      from: "Creator:ref:creator:charli-damelio",
      to: "Trend:say-so-dance",
      label: "BELONGS_TO",
    },
    {
      key: "e2",
      from: "Trend:say-so-dance",
      to: "Motif:motif:pandemic-era-viral",
      label: "USES_MOTIF",
    },
    {
      key: "e3",
      from: "Trend:laxed-siren-beat",
      to: "Motif:motif:pandemic-era-viral",
      label: "USES_MOTIF",
    },
  ];

  const extracted = extractEntityPathFromRows(
    [
      {
        path_nodes: [
          "Creator:ref:creator:charli-damelio",
          "Account:tiktok:@charlidamelio",
          "Content:say-so-dance:c3",
          "Trend:say-so-dance",
          "Motif:motif:pandemic-era-viral",
          "Trend:laxed-siren-beat",
        ],
        hops: 5,
      },
    ],
    edges,
    cypher
  );

  assert.equal(extracted.found, true);
  assert.equal(extracted.hops, 5);
  assert.deepEqual(extracted.visualNodeKeys, [
    "Creator:ref:creator:charli-damelio",
    "Trend:say-so-dance",
    "Motif:motif:pandemic-era-viral",
    "Trend:laxed-siren-beat",
  ]);
  assert.deepEqual(extracted.visualEdgeKeys, ["e1", "e2", "e3"]);
  assert.deepEqual(
    computeHighlightedEdgeKeys(extracted.visualNodeKeys, edges),
    ["e1", "e2", "e3"]
  );

  const filtered = filterHubsByKind(
    [
      {
        entity_kind: "creator",
        entity_id: "c1",
        label: "C1",
        global_ref: "",
        trend_ids: ["demo-dance", "t1"],
        trend_count: 2,
        clip_count: 2,
      },
      {
        entity_kind: "motif",
        entity_id: "m1",
        label: "m1",
        global_ref: "",
        trend_ids: ["t1", "t2"],
        trend_count: 2,
        clip_count: 2,
      },
    ],
    "motif",
    new Set(["demo-dance"])
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].entity_id, "m1");
});

test("relateCrossCheckPure builds read-only Cypher queries and flags URL collisions, creators, and motifs", () => {
  const queries = buildDraftCrossCheckQueries();
  assert.ok(queries.urlsCypher.includes("RETURN c.url AS url"));
  assert.ok(queries.creatorsCypher.includes("cr.global_ref AS global_ref"));

  const findings = evaluateCrossCheckResponses(
    {
      trendId: "new-challenge",
      motifs: ["format:tiktok-choreography"],
      creators: [{ id: "p1", display: "Charli D'Amelio" }],
      contents: [
        {
          id: "c1",
          platform: "youtube",
          account: "@charlidamelio",
          published: "2020-03-01",
          url: "https://youtu.be/fCZVL_8D048?si=tracking",
        },
      ],
    },
    config.platforms,
    {
      urlRows: [
        {
          url: "https://www.youtube.com/watch?v=fCZVL_8D048",
          step_id: "c2",
          trend_id: "renegade-dance",
          trend_name: "Renegade Dance",
        },
      ],
      creatorRows: [
        {
          creator_uid: "ref:creator:charli-damelio",
          display: "Charli D'Amelio",
          global_ref: "creator:charli-damelio",
          accounts: ["tiktok:@charlidamelio"],
          trend_ids: ["renegade-dance", "say-so-dance"],
        },
      ],
      motifRows: [
        {
          motif_id: "format:tiktok-choreography",
          trend_ids: ["renegade-dance", "blinding-lights-challenge"],
        },
      ],
      dateRows: [
        {
          trend_id: "renegade-dance",
          earliest_published: "2019-09-25",
        },
      ],
    }
  );

  const dupUrl = findings.find((f) => f.kind === "duplicate_url");
  assert.ok(dupUrl);
  assert.deepEqual(dupUrl.trendIds, ["renegade-dance"]);

  const creatorMatch = findings.find((f) => f.kind === "creator_match");
  assert.ok(creatorMatch);
  assert.equal(creatorMatch.suggestedRef, "creator:charli-damelio");
  assert.equal(creatorMatch.creatorLocalId, "p1");

  const motifMatch = findings.find((f) => f.kind === "shared_motif");
  assert.ok(motifMatch);
  assert.deepEqual(motifMatch.trendIds, [
    "blinding-lights-challenge",
    "renegade-dance",
  ]);
});
