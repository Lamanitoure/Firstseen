import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadConfig } from "../src/core/config";
import { buildTrendJson } from "../src/core/export";
import { formatMotifLabel, stripMotifPrefix } from "../src/core/motifs";
import { validateDraftSubmission } from "../src/core/validator";
import type { Trend } from "../src/schema/trend.schema";
import { LocalSignalStore } from "../src/submissions/localSignalStore";
import { LocalSubmissionStore } from "../src/submissions/localStore";
import {
  SubmissionService,
  SubmissionServiceError,
} from "../src/submissions/service";
import { compileTrendProposal } from "../src/submissions/proposal";
import { SignalService, SignalServiceError } from "../src/submissions/signalService";
import type { SignalRecord } from "../src/submissions/types";
import {
  buildCandidateTrendObject,
  collectMultiAccountCreatorIds,
  filterExistingTrendOptions,
  hydrateDraftFromSignal,
  parseApproxPublishedDate,
  resolveContributeLane,
  resolveDossierHeadingKey,
  resolveDossierSubtitleKey,
  resolveDossierWorkflowStage,
  togglePendingExistingMode,
} from "../src/web/components/contribute/contributeDraft";
import {
  buildSignalCrossCheckInput,
  buildSignalSubmitPayload,
  createInitialSignalDraft,
  validateSignalDraft,
} from "../src/web/components/contribute/signalDraft";
import {
  buildPivotApprovalProposal,
  buildUnifiedModerationQueue,
  createInitialPivotEdits,
  hasCompletePivotEdits,
  inspectMissingPivotFields,
} from "../src/web/components/moderation/moderationPivotUtils";

const config = loadConfig();

function makeBaseTrend(overrides?: Partial<Trend>): Trend {
  return {
    id: "base-documented-trend",
    kind: "dance",
    names: { en: "Base Documented Trend", fr: "Tendance de base" },
    name_origin_locale: "en",
    aliases: [],
    motifs: ["motif:flash-mob-wave"],
    summary: { en: "Documented baseline trend for two-lane tests." },
    creators: [{ id: "p1", display: "Origin Creator" }],
    contents: [
      {
        id: "c1",
        title: { en: "Earliest recorded clip" },
        platform: "tiktok",
        account: "@origin",
        creator: "p1",
        published: "2023-05-10",
        date_precision: "day",
        country: "FR",
        country_meaning: "documented_in",
        url: "https://www.tiktok.com/@origin/video/987654321",
        availability: "available",
        derives_from: [],
        certainty: "documented",
        sources: [
          {
            url: "https://example.com/article",
            title: "Press trace",
            publisher: "Archive Daily",
            kind: "press",
            retrieved: "2023-05-12",
          },
        ],
      },
    ],
    claims: [],
    ...overrides,
  };
}

test("signalDraft validates express signal fields and builds submission & cross-check payloads", () => {
  const empty = createInitialSignalDraft();
  assert.equal(empty.mode, "new_trend");
  assert.equal(validateSignalDraft(empty).valid, false);

  const invalidDate = {
    ...empty,
    evidenceUrl: "https://www.tiktok.com/@user/video/42",
    publishedApprox: "March 2020",
    note: "Found early post",
  };
  const dateRes = validateSignalDraft(invalidDate);
  assert.equal(dateRes.valid, false);
  assert.equal(dateRes.errors.publishedApprox, "signal.err_date");

  const validDraft = {
    ...empty,
    trendTitle: "Siren Beat Origin",
    evidenceUrl: "https://www.tiktok.com/@user/video/42",
    publishedApprox: "2020-02",
    country: "nz",
    note: "Posted before main remix trend exploded",
  };
  assert.equal(validateSignalDraft(validDraft).valid, true);

  const payload = buildSignalSubmitPayload({
    draft: validDraft,
    lang: "fr",
    honeypot: "",
    turnstileToken: "",
  });
  assert.equal(payload.mode, "new_trend");
  assert.equal(payload.country, "NZ");
  assert.equal(payload.locale, "fr");
  assert.equal(payload.origin, "human");

  const crossInput = buildSignalCrossCheckInput(validDraft);
  assert.ok(crossInput);
  assert.equal(crossInput.contents[0].url, "https://www.tiktok.com/@user/video/42");
});

test("resolveContributeLane, parseApproxPublishedDate, and formatMotifLabel behave cleanly", () => {
  assert.equal(resolveContributeLane({}), "dossier");
  assert.equal(resolveContributeLane({ initialLane: "dossier" }), "dossier");
  assert.equal(
    resolveContributeLane({ mode: "earlier_trace", targetTrendId: "renegade-dance" }),
    "dossier"
  );
  assert.equal(resolveContributeLane({ signalId: "SIG-2026-AB12" }), "dossier");

  assert.deepEqual(parseApproxPublishedDate("2020"), {
    published: "2020-01-01",
    datePrecision: "year",
  });
  assert.deepEqual(parseApproxPublishedDate("2020-04"), {
    published: "2020-04-01",
    datePrecision: "month",
  });
  assert.deepEqual(parseApproxPublishedDate("2020-04-12"), {
    published: "2020-04-12",
    datePrecision: "day",
  });

  const frStrings = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "locales", "fr.json"), "utf-8")
  ) as Record<string, string>;
  assert.equal(stripMotifPrefix("motif:flash-mob-wave"), "flash-mob-wave");
  assert.equal(
    formatMotifLabel("motif:flash-mob-wave", frStrings),
    "Vague flash mob"
  );
  assert.equal(
    formatMotifLabel("sound:custom-rhythm", {}),
    "Custom rhythm"
  );
  assert.equal(togglePendingExistingMode(null, "correction"), "correction");
  assert.equal(togglePendingExistingMode("correction", "correction"), null);
  assert.equal(togglePendingExistingMode("correction", "earlier_trace"), "earlier_trace");
  assert.equal(togglePendingExistingMode("earlier_trace", "earlier_trace"), null);

  const sampleOptions = [
    { id: "renegade-dance", title: "Renegade Dance" },
    { id: "jerusalema-dance-challenge", title: "Jerusalema Dance Challenge" },
  ];
  assert.equal(filterExistingTrendOptions(sampleOptions, "").length, 2);
  assert.deepEqual(
    filterExistingTrendOptions(sampleOptions, "renegade").map((o) => o.id),
    ["renegade-dance"]
  );
  assert.deepEqual(
    filterExistingTrendOptions(sampleOptions, "nonexistent"),
    []
  );

  assert.equal(
    resolveDossierWorkflowStage({
      isExistingTrend: false,
      hasActiveSignal: false,
      pendingExistingMode: null,
    }),
    "editing_new_record"
  );
  assert.equal(
    resolveDossierWorkflowStage({
      isExistingTrend: false,
      hasActiveSignal: false,
      pendingExistingMode: "earlier_trace",
    }),
    "selecting_existing_record"
  );
  assert.equal(
    resolveDossierWorkflowStage({
      isExistingTrend: true,
      hasActiveSignal: false,
      pendingExistingMode: "earlier_trace",
    }),
    "existing_loaded"
  );

  assert.equal(
    resolveDossierHeadingKey({
      lane: "dossier",
      mode: "new",
      pendingExistingMode: null,
    }),
    "contribute.title"
  );
  assert.equal(
    resolveDossierHeadingKey({
      lane: "dossier",
      mode: "new",
      pendingExistingMode: "earlier_trace",
    }),
    "contribute.title_earlier_trace"
  );
  assert.equal(
    resolveDossierHeadingKey({
      lane: "dossier",
      mode: "new",
      pendingExistingMode: "correction",
    }),
    "contribute.title_correction"
  );
  assert.equal(
    resolveDossierSubtitleKey({
      lane: "dossier",
      workflowStage: "selecting_existing_record",
      pendingExistingMode: "earlier_trace",
    }),
    "contribute.mode_earlier_description"
  );
  assert.equal(
    resolveDossierSubtitleKey({
      lane: "dossier",
      workflowStage: "existing_loaded",
      pendingExistingMode: null,
    }),
    null
  );

  // Progressive disclosure helper: only creators with >1 distinct non-empty account require identity_source
  const singleAccount = collectMultiAccountCreatorIds([
    { creator: "p1", account: "@Alice" },
    { creator: "p1", account: " @alice " },
    { creator: "p2", account: "" },
    { creator: "p2", account: "@bob" },
  ]);
  assert.deepEqual([...singleAccount], []);

  const multiAccount = collectMultiAccountCreatorIds([
    { creator: "p1", account: "@alice_tiktok" },
    { creator: "p1", account: "@alice_ig" },
    { creator: "p2", account: "@bob" },
  ]);
  assert.deepEqual([...multiAccount], ["p1"]);
});

test("hydrateDraftFromSignal prefills new trend and earlier trace drafts accurately", () => {
  const baseTrend = makeBaseTrend();
  const payload = buildTrendJson(baseTrend, config, {
    firstSeen: () => ({ id: "c1", published: "2023-05-10" }),
    pathToCountry: () => null,
    lineageConfidence: () => null,
    conflictingClaims: () => [],
    platformBridges: () => [],
    relatedTrends: () => [],
  });

  const newSignal: SignalRecord = {
    id: "SIG-2026-11AA",
    mode: "new_trend",
    trendTitle: "Danse Test FR",
    evidenceUrl: "https://youtu.be/dQw4w9WgXcQ",
    canonicalUrl: "youtube.com/watch?v=dQw4w9WgXcQ",
    platform: "youtube",
    publishedApprox: "2024-07",
    country: "FR",
    note: "Vidéo source originale documentée",
    locale: "fr",
    origin: "human",
    urlCheck: {
      url: "https://youtu.be/dQw4w9WgXcQ",
      ok: true,
      statusCategory: "reachable",
      statusCode: 200,
      checkedAt: "2026-11-30T00:00:00.000Z",
    },
    matchedTrendIds: [],
    status: "pending",
    provider: "local",
    createdAt: "2026-11-30T00:00:00.000Z",
  };

  const newHydrated = hydrateDraftFromSignal(newSignal, config, null, new Set());
  assert.equal(newHydrated.mode, "new");
  assert.equal(newHydrated.sourceSignalId, "SIG-2026-11AA");
  assert.equal(newHydrated.draft.trendId, "danse-test-fr");
  assert.equal(newHydrated.draft.names.fr, "Danse Test FR");
  assert.equal(newHydrated.draft.contents[0].platform, "youtube");
  assert.equal(newHydrated.draft.contents[0].published, "2024-07-01");
  assert.equal(newHydrated.draft.contents[0].date_precision, "month");

  const earlierSignal: SignalRecord = {
    ...newSignal,
    id: "SIG-2026-22BB",
    mode: "earlier_trace",
    targetTrendId: baseTrend.id,
    trendTitle: "Post plus ancien",
    publishedApprox: "2023-01",
  };

  const earlierHydrated = hydrateDraftFromSignal(earlierSignal, config, payload);
  assert.equal(earlierHydrated.mode, "earlier_trace");
  assert.equal(earlierHydrated.targetTrendId, baseTrend.id);
  assert.equal(earlierHydrated.draft.contents.length, 2);
  assert.equal(earlierHydrated.draft.contents[0].published, "2023-01-01");
  assert.equal(earlierHydrated.draft.contents[0].date_precision, "month");
});

test("single-language draft validates via validateDraftSubmission and end-to-end Signal -> Dossier -> Pivot approval works", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-two-lanes-"));
  const trendsDir = path.join(tmpDir, "trends");
  const storageDir = path.join(tmpDir, "store");
  fs.mkdirSync(trendsDir, { recursive: true });

  try {
    const baseTrend = makeBaseTrend();
    const archive: Trend[] = [baseTrend];
    let reloads = 0;

    const signalStore = new LocalSignalStore({ storageDir });
    const submissionStore = new LocalSubmissionStore({ storageDir, trendsDir });

    const signalService = new SignalService({
      config,
      runtime: {
        getTrends: () => archive,
        reloadArchive: () => {
          reloads += 1;
        },
      },
      repository: signalStore,
      probeFn: async (url) => ({
        url,
        ok: true,
        statusCategory: "reachable",
        statusCode: 200,
        checkedAt: "2026-11-30T00:00:00.000Z",
      }),
    });

    const submissionService = new SubmissionService({
      config,
      runtime: {
        getTrends: () => archive,
        reloadArchive: () => {
          reloads += 1;
        },
      },
      repository: submissionStore,
      github: null,
      probeFn: async (url) => ({
        url,
        ok: true,
        statusCategory: "reachable",
        statusCode: 200,
        checkedAt: "2026-11-30T00:00:00.000Z",
      }),
      onSubmissionApproved: async (item) => {
        if (item.sourceSignalId) {
          await signalService.markPromoted(item.sourceSignalId, {
            submissionId: item.id,
            trendId: item.targetTrendId,
            reviewNote: item.reviewNote,
          });
        }
      },
    });

    // Rejects signal for non-existent targetTrendId
    await assert.rejects(
      () =>
        signalService.createSignal({
          mode: "earlier_trace",
          targetTrendId: "missing-trend",
          evidenceUrl: "https://example.com/post/1",
          note: "Missing trend",
        }),
      (err: unknown) => err instanceof SignalServiceError && err.statusCode === 404
    );

    // Create a French signal
    const sigRes = await signalService.createSignal({
      mode: "new_trend",
      trendTitle: "Danse Automne",
      evidenceUrl: "https://www.instagram.com/reel/AutumnDance01/",
      publishedApprox: "2024-09",
      country: "FR",
      note: "Signalement initial en français",
      locale: "fr",
      origin: "human",
    });
    assert.match(sigRes.trackingId, /^SIG-\d{4}-[0-9A-F]{4}$/);
    assert.match(sigRes.trackingAccessToken, /^[A-Za-z0-9_-]{43}$/);
    const createdSignal = (await signalService.getSignalById(sigRes.trackingId))!;
    assert.deepEqual(
      await signalService.getPublicStatus(sigRes.trackingId, sigRes.trackingAccessToken),
      {
        trackingId: sigRes.trackingId,
        status: "pending",
        createdAt: createdSignal.createdAt,
      }
    );
    assert.notEqual(
      createdSignal.accessTokenHash,
      sigRes.trackingAccessToken
    );
    await assert.rejects(
      () => signalService.getPublicStatus(sigRes.trackingId, "not-the-private-token"),
      (err: unknown) => err instanceof SignalServiceError && err.statusCode === 404
    );

    // Hydrate into French-only candidate (no English strings)
    const frCandidateObj = buildCandidateTrendObject({
      trendId: "danse-automne",
      kind: "dance",
      names: { fr: "Danse Automne" },
      nameOriginLocale: "fr",
      aliasesRaw: "",
      motifsRaw: "motif:flash-mob-wave",
      summaries: { fr: "Résumé rédigé uniquement en français." },
      creators: [{ id: "p1", display: "Léa Danse", ref: "", identity_source: "" }],
      contents: [
        {
          id: "c1",
          title: { fr: "Vidéo inaugurale" },
          description: {},
          platform: "instagram",
          account: "@leadanse",
          creator: "p1",
          published: "2024-09-01",
          date_precision: "month",
          country: "FR",
          country_meaning: "documented_in",
          url: "https://www.instagram.com/reel/AutumnDance01/",
          availability: "available",
          archive_url: "",
          mediaType: "none",
          mediaVideoUrl: "",
          mediaEmbedUrl: "",
          mediaPlatformThumbnailUrl: "",
          mediaIllustrationUrl: "",
          mediaVisualPreference: "platform_thumbnail",
          mediaDurationSec: "",
          derives_from: [],
          certainty: "documented",
          sources: [
            {
              url: "https://example.com/fr-source",
              title: "",
              publisher: "",
              kind: "press",
              retrieved: "2024-09-05",
            },
          ],
        },
      ],
      claims: [],
      defaultLocale: config.default_locale,
    });

    const draftCheck = validateDraftSubmission(frCandidateObj, config);
    assert.equal(draftCheck.valid, true);
    assert.deepEqual(draftCheck.missingPivotLocales, ["en"]);
    assert.deepEqual(draftCheck.presentLocales, ["fr"]);
    assert.ok(draftCheck.trend);

    // Submit French-only dossier referencing the signal
    const subRes = await submissionService.createSubmission({
      mode: "new",
      proposal: {
        targetTrendId: draftCheck.trend.id,
        operations: compileTrendProposal(null, draftCheck.trend),
      },
      contributorNote: "Promu depuis le signal",
      sourceSignalId: sigRes.trackingId,
      origin: "human",
    });
    assert.deepEqual(subRes.missingPivotLocales, ["en"]);

    // Queue shows both items
    const storedSignal = (await signalService.getSignalById(sigRes.trackingId))!;
    const storedSubmissions = await submissionService.listModerationItems();
    const queue = buildUnifiedModerationQueue({
      signals: [storedSignal],
      submissions: storedSubmissions,
      typeFilter: "all",
      statusFilter: "pending",
    });
    assert.equal(queue.length, 2);

    // Direct approval without English pivot fails with 400
    await assert.rejects(
      () => submissionService.approveSubmission(subRes.trackingId),
      (err: unknown) =>
        err instanceof SubmissionServiceError && err.statusCode === 400
    );

    // ModerationPivotUtils completes missing English fields
    const pendingSub = storedSubmissions[0];
    assert.ok(pendingSub.preview);
    const spec = inspectMissingPivotFields(pendingSub.preview, "en");
    assert.equal(spec.missingTrendName, true);
    assert.equal(spec.missingTrendSummary, true);
    assert.deepEqual(spec.missingContentIds, ["c1"]);

    const edits = createInitialPivotEdits(pendingSub.preview, "en");
    edits.trendName = "Autumn Dance";
    edits.trendSummary = "Summary drafted in French and translated for publication.";
    edits.contentTitles["c1"] = "Inaugural clip";
    assert.equal(hasCompletePivotEdits(pendingSub.preview, edits, "en"), true);

    assert.ok(pendingSub.proposal);
    const approvalProposal = buildPivotApprovalProposal(
      pendingSub.proposal,
      pendingSub.preview,
      edits,
      "en"
    );
    assert.equal(approvalProposal.operations.length, 1);
    assert.equal(approvalProposal.operations[0].type, "create_trend");

    const approved = await submissionService.approveSubmission(
      subRes.trackingId,
      "Approved after English pivot",
      approvalProposal
    );
    assert.equal(approved.status, "approved");
    assert.deepEqual(approved.missingPivotLocales, []);
    assert.deepEqual(approved.audit?.map((event) => event.type), [
      "submitted",
      "proposal_amended",
      "approved",
    ]);
    assert.equal(reloads, 1);
    assert.equal(
      fs.existsSync(path.join(trendsDir, "danse-automne.yaml")),
      true
    );

    // Signal automatically marked promoted
    const promotedSignal = (await signalService.getSignalById(sigRes.trackingId))!;
    assert.equal(promotedSignal.status, "promoted");
    assert.equal(promotedSignal.promotedSubmissionId, subRes.trackingId);
    assert.equal(promotedSignal.promotedTrendId, "danse-automne");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
