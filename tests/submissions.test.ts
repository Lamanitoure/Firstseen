import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadConfig } from "../src/core/config";
import { buildTrendJson } from "../src/core/export";
import type { Trend } from "../src/schema/trend.schema";
import { buildSubmissionDiffSummary } from "../src/submissions/diffSummary";
import { LocalSubmissionStore } from "../src/submissions/localStore";
import { ModerationAuthManager } from "../src/submissions/moderationAuth";
import { resolveModerationRuntimeConfig } from "../src/submissions/moderationConfig";
import {
  BoundedPreviewCache,
  fetchPublicMediaPreview,
  parsePublicPreviewPayload,
  resolvePreviewProvider,
} from "../src/submissions/oembedPreview";
import { PersistentStoreCorruptionError } from "../src/submissions/persistence";
import { createSlidingWindowLimiter } from "../src/submissions/rateLimit";
import { SubmissionService, SubmissionServiceError } from "../src/submissions/service";
import { resolveSubmissionStorageDir } from "../src/submissions/storageConfig";
import {
  ArchiveProposalSchema,
  compileTrendProposal,
} from "../src/submissions/proposal";
import {
  GitHubSubmissionAdapter,
  parseGitHubSubmissionManifest,
} from "../src/submissions/githubAdapter";
import { verifyHumanSubmission } from "../src/submissions/turnstile";
import {
  isBlockedIpAddress,
  probeUrlReachability,
  validateCheckableUrl,
} from "../src/submissions/urlProber";
import {
  buildHumanValidationDiagnostics,
  hydrateDraftFromTrend,
  nextSequentialId,
  slugifyTrendName,
} from "../src/web/components/contribute/contributeDraft";

const config = loadConfig();

function makeSampleTrend(overrides?: Partial<Trend>): Trend {
  return {
    id: "sample-origin-dance",
    kind: "dance",
    names: { en: "Sample Origin Dance", fr: "Danse Exemple" },
    name_origin_locale: "en",
    aliases: ["Sample Dance"],
    motifs: ["hand-wave"],
    summary: { en: "Sample archival dossier used in tests." },
    creators: [{ id: "p1", display: "Creator Alpha" }],
    contents: [
      {
        id: "c1",
        title: { en: "Original Video" },
        platform: "tiktok",
        account: "@alpha",
        creator: "p1",
        published: "2024-03-10",
        date_precision: "day",
        country: "FR",
        country_meaning: "documented_in",
        url: "https://www.tiktok.com/@alpha/video/1111111111",
        availability: "available",
        derives_from: [],
        certainty: "documented",
        sources: [
          {
            url: "https://example.com/report",
            title: "Press report",
            publisher: "Daily Archive",
            kind: "press",
            retrieved: "2024-03-12",
          },
        ],
      },
    ],
    claims: [],
    ...overrides,
  };
}

function proposalFor(existing: Trend | null, candidate: Trend) {
  return {
    targetTrendId: candidate.id,
    operations: compileTrendProposal(existing, candidate),
  };
}

test("urlProber blocks private/metadata IPs, unsafe URL schemes, and private redirects", async () => {
  for (const blocked of [
    "127.0.0.1",
    "10.0.0.1",
    "172.16.4.2",
    "192.168.1.50",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
  ]) {
    assert.equal(isBlockedIpAddress(blocked), true, `Expected blocked: ${blocked}`);
  }

  for (const allowed of ["93.184.216.34", "1.1.1.1", "2606:4700:4700::1111"]) {
    assert.equal(isBlockedIpAddress(allowed), false, `Expected allowed: ${allowed}`);
  }

  assert.equal(validateCheckableUrl("file:///etc/passwd"), null);
  assert.equal(validateCheckableUrl("javascript:alert(1)"), null);
  assert.equal(validateCheckableUrl("http://localhost:3000/"), null);
  assert.equal(validateCheckableUrl("https://metadata.google.internal/computeMetadata/v1/"), null);
  assert.equal(validateCheckableUrl("https://user:pass@example.com/"), null);
  assert.ok(validateCheckableUrl("https://example.com/post/1"));

  const dnsBlocked = await probeUrlReachability("https://internal.example.com/a", {
    lookupFn: async () => [{ address: "10.0.0.8" }],
  });
  assert.equal(dnsBlocked.ok, false);
  assert.equal(dnsBlocked.statusCategory, "blocked");

  const redirectToLocal = await probeUrlReachability("https://example.com/start", {
    lookupFn: async () => [{ address: "93.184.216.34" }],
    fetchFn: async () =>
      new Response(null, {
        status: 302,
        headers: { location: "http://127.0.0.1:8080/secret" },
      }),
  });
  assert.equal(redirectToLocal.ok, false);
  assert.equal(redirectToLocal.statusCategory, "blocked");

  let callCount = 0;
  const redirectToPublic = await probeUrlReachability("https://example.com/short", {
    lookupFn: async () => [{ address: "93.184.216.34" }],
    fetchFn: async (_url, init) => {
      callCount += 1;
      if (callCount === 1) {
        return new Response(null, {
          status: 301,
          headers: { location: "https://example.org/final" },
        });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 405 });
      }
      return new Response("ok", { status: 200 });
    },
  });
  assert.equal(redirectToPublic.ok, true);
  assert.equal(redirectToPublic.statusCategory, "redirected");
  assert.equal(redirectToPublic.statusCode, 200);
  assert.equal(redirectToPublic.finalUrl, "https://example.org/final");

  const timedOut = await probeUrlReachability("https://example.com/slow", {
    lookupFn: async () => [{ address: "93.184.216.34" }],
    fetchFn: async () => {
      const err = new Error("Aborted");
      err.name = "AbortError";
      throw err;
    },
  });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.statusCategory, "timeout");
});

test("rateLimit enforces sliding window quotas per key and recovers after window", () => {
  const limiter = createSlidingWindowLimiter({ windowMs: 1000, maxRequests: 2 });
  assert.equal(limiter.check("1.2.3.4", 100).allowed, true);
  assert.equal(limiter.check("1.2.3.4", 200).allowed, true);
  const blocked = limiter.check("1.2.3.4", 300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  assert.equal(limiter.check("5.6.7.8", 300).allowed, true);
  assert.equal(limiter.check("1.2.3.4", 1200).allowed, true);
});

test("verifyHumanSubmission enforces honeypot and optional Turnstile verification", async () => {
  assert.deepEqual(await verifyHumanSubmission({ honeypot: "http://spam.example" }), {
    ok: false,
    reason: "honeypot_triggered",
  });

  assert.deepEqual(await verifyHumanSubmission({ honeypot: "" }), { ok: true });

  assert.deepEqual(
    await verifyHumanSubmission({ honeypot: "", secretKey: "secret-key", token: "" }),
    { ok: false, reason: "missing_turnstile" }
  );

  const okVerify = await verifyHumanSubmission({
    honeypot: "",
    secretKey: "secret-key",
    token: "valid-token",
    fetchFn: async () => new Response(JSON.stringify({ success: true }), { status: 200 }),
  });
  assert.deepEqual(okVerify, { ok: true });

  const failVerify = await verifyHumanSubmission({
    honeypot: "",
    secretKey: "secret-key",
    token: "bad-token",
    fetchFn: async () => new Response(JSON.stringify({ success: false }), { status: 200 }),
  });
  assert.deepEqual(failVerify, { ok: false, reason: "turnstile_failed" });
});

test("ModerationAuthManager supports first-run setup claim, passcode verification, and Bearer tokens", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-auth-"));
  try {
    const auth = new ModerationAuthManager({
      storageDir: tmpDir,
      sessionKey: "test-signing-key",
    });

    assert.deepEqual(auth.getStatus(), { configured: false, authSource: "unclaimed" });
    assert.deepEqual(auth.claimInitialPasscode("short"), {
      ok: false,
      error: "passcode_too_short",
    });

    assert.deepEqual(auth.claimInitialPasscode("moderator-secret-2026"), { ok: true });
    assert.deepEqual(auth.getStatus(), { configured: true, authSource: "claimed" });
    assert.deepEqual(auth.claimInitialPasscode("another-secret-2026"), {
      ok: false,
      error: "already_configured",
    });

    assert.equal(auth.verifyPasscode("moderator-secret-2026"), true);
    assert.equal(auth.verifyPasscode("wrong-passcode"), false);

    const token = auth.issueToken(60_000);
    assert.equal(auth.verifyBearerToken(`Bearer ${token}`), true);
    assert.equal(auth.verifyBearerToken(`Bearer ${token}x`), false);
    assert.equal(auth.verifyBearerToken(undefined), false);

    const expired = auth.issueToken(-1000);
    assert.equal(auth.verifyBearerToken(`Bearer ${expired}`), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("production moderation configuration requires stable secrets and disables public setup", () => {
  assert.throws(
    () => resolveModerationRuntimeConfig({ nodeEnv: "production" }),
    /MODERATION_ADMIN_SECRET/
  );
  assert.throws(
    () =>
      resolveModerationRuntimeConfig({
        nodeEnv: "production",
        adminSecret: "moderator-secret",
      }),
    /MODERATION_SESSION_SECRET/
  );

  const production = resolveModerationRuntimeConfig({
    nodeEnv: "production",
    adminSecret: "moderator-secret",
    sessionSecret: "stable-session-secret",
  });
  assert.equal(production.allowInitialSetup, false);

  const sessionDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-auth-session-"));
  try {
    const firstProcess = new ModerationAuthManager({
      storageDir: sessionDir,
      sessionKey: production.sessionSecret,
      allowInitialSetup: false,
    });
    const stableToken = firstProcess.issueToken(60_000);
    const restartedProcess = new ModerationAuthManager({
      storageDir: sessionDir,
      sessionKey: production.sessionSecret,
      allowInitialSetup: false,
    });
    assert.equal(restartedProcess.verifyBearerToken(`Bearer ${stableToken}`), true);
  } finally {
    fs.rmSync(sessionDir, { recursive: true, force: true });
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-auth-disabled-"));
  try {
    const auth = new ModerationAuthManager({
      storageDir: tmpDir,
      allowInitialSetup: false,
    });
    assert.deepEqual(auth.claimInitialPasscode("moderator-secret-2026"), {
      ok: false,
      error: "setup_disabled",
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("production moderation requires an explicit durable storage directory", () => {
  assert.throws(
    () =>
      resolveSubmissionStorageDir({
        rootDir: "/archive",
        nodeEnv: "production",
      }),
    /FIRSTSEEN_STORAGE_DIR/
  );
  assert.equal(
    resolveSubmissionStorageDir({
      rootDir: "/archive",
      nodeEnv: "production",
      configuredDir: "/mounted/queue",
    }),
    "/mounted/queue"
  );
  assert.throws(
    () =>
      resolveSubmissionStorageDir({
        rootDir: "/archive",
        nodeEnv: "production",
      }),
    /FIRSTSEEN_STORAGE_DIR/
  );
});

test("LocalSubmissionStore surfaces corrupted data instead of hiding the moderation queue", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-store-corrupt-"));
  try {
    fs.writeFileSync(path.join(tmpDir, "submissions.json"), "{not-json", "utf-8");
    const store = new LocalSubmissionStore({
      storageDir: tmpDir,
      trendsDir: path.join(tmpDir, "trends"),
    });
    assert.throws(() => store.list(), PersistentStoreCorruptionError);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("SubmissionService creates local submissions, blocks V18 duplicates, summarizes earlier traces, and writes approved YAML", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-sub-"));
  const trendsDir = path.join(tmpDir, "trends");
  const storageDir = path.join(tmpDir, "store");
  fs.mkdirSync(trendsDir, { recursive: true });

  try {
    const existingTrend = makeSampleTrend();
    let archive: Trend[] = [existingTrend];
    let reloadCount = 0;

    const store = new LocalSubmissionStore({ storageDir, trendsDir });
    const service = new SubmissionService({
      config,
      runtime: {
        getTrends: () => archive,
        reloadArchive: () => {
          reloadCount += 1;
        },
      },
      localStore: store,
      github: null,
      probeFn: async (url) => ({
        url,
        ok: true,
        statusCategory: "reachable",
        statusCode: 200,
        checkedAt: "2026-11-30T00:00:00.000Z",
      }),
    });

    // Rejects invalid schema
    await assert.rejects(
      () =>
        service.createSubmission({
          mode: "new",
          proposal: { targetTrendId: "bad", operations: [] },
        }),
      (err: unknown) => err instanceof SubmissionServiceError && err.statusCode === 400
    );

    // Rejects duplicate V18 URL on new trend
    const duplicateUrlCandidate = makeSampleTrend({
      id: "brand-new-id",
      contents: [
        {
          ...existingTrend.contents[0],
          id: "c1",
          url: "https://tiktok.com/@alpha/video/1111111111?share=1",
        },
      ],
    });
    await assert.rejects(
      () =>
        service.createSubmission({
          mode: "new",
          proposal: proposalFor(null, duplicateUrlCandidate),
        }),
      (err: unknown) => err instanceof SubmissionServiceError && err.statusCode === 409
    );

    // Accepts valid new trend
    const newCandidate = makeSampleTrend({
      id: "second-unique-trend",
      names: { en: "Second Unique Trend" },
      contents: [
        {
          ...existingTrend.contents[0],
          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        },
      ],
    });
    const created = await service.createSubmission({
      mode: "new",
      proposal: proposalFor(null, newCandidate),
    });
    assert.match(created.trackingId, /^FS-\d{4}-[0-9A-F]{4}$/);
    assert.equal(created.provider, "local");
    assert.equal(created.status, "pending");
    assert.match(created.trackingAccessToken, /^[A-Za-z0-9_-]{40,}$/);
    const persisted = store.getById(created.trackingId)!;
    assert.ok(persisted.proposal);
    assert.equal("candidate" in persisted, false);
    assert.equal("yaml" in persisted, false);
    assert.deepEqual(persisted.audit?.map((event) => event.type), ["submitted"]);
    assert.ok(persisted.audit?.[0].proposal);
    assert.match(persisted.accessTokenHash ?? "", /^[a-f0-9]{64}$/);
    assert.equal(JSON.stringify(persisted).includes(created.trackingAccessToken), false);
    assert.deepEqual(
      await service.getPublicStatus(created.trackingId, created.trackingAccessToken),
      {
        trackingId: created.trackingId,
        status: "pending",
        createdAt: persisted.createdAt,
      }
    );
    await assert.rejects(
      () => service.getPublicStatus(created.trackingId, "not-the-private-token"),
      (err: unknown) => err instanceof SubmissionServiceError && err.statusCode === 404
    );

    // Approves submission, writes YAML, and reloads runtime
    const approved = await service.approveSubmission(created.trackingId, "Looks clean");
    assert.equal(approved.status, "approved");
    assert.deepEqual(approved.audit?.map((event) => event.type), ["submitted", "approved"]);
    assert.equal(reloadCount, 1);
    assert.equal(fs.existsSync(path.join(trendsDir, "second-unique-trend.yaml")), true);
    assert.deepEqual(
      await service.getPublicStatus(created.trackingId, created.trackingAccessToken),
      {
        trackingId: created.trackingId,
        status: "approved",
        createdAt: persisted.createdAt,
        approvedTrendId: "second-unique-trend",
      }
    );

    // Earlier trace summary detects earlier date and newly added step
    const earlierCandidate = makeSampleTrend({
      contents: [
        {
          ...existingTrend.contents[0],
          id: "c2",
          published: "2024-02-01",
          url: "https://www.instagram.com/reel/Earlier123/",
        },
        existingTrend.contents[0],
      ],
    });
    const diff = buildSubmissionDiffSummary({
      mode: "earlier_trace",
      candidate: earlierCandidate,
      existing: existingTrend,
      defaultLocale: config.default_locale,
      contributorNote: "Found earlier upload",
    });
    assert.equal(diff.isEarlierTrace, true);
    assert.equal(diff.earliestBefore, "2024-03-10");
    assert.equal(diff.earliestAfter, "2024-02-01");
    assert.equal(diff.addedSteps.length, 1);
    assert.equal(diff.addedSteps[0].id, "c2");

    const earlierSubmission = await service.createSubmission({
      mode: "earlier_trace",
      proposal: proposalFor(existingTrend, earlierCandidate),
      contributorNote: "Found earlier upload",
    });
    const rejected = await service.rejectSubmission(
      earlierSubmission.trackingId,
      "Needs stronger source"
    );
    assert.equal(rejected.status, "rejected");
    assert.equal(rejected.reviewNote, "Needs stronger source");
    assert.deepEqual(rejected.audit?.map((event) => event.type), ["submitted", "rejected"]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("ArchiveProposalSchema rejects empty and mixed creation proposals", () => {
  assert.equal(
    ArchiveProposalSchema.safeParse({
      targetTrendId: "sample-origin-dance",
      baseTrendRevision: null,
      operations: [],
    }).success,
    false
  );
  assert.equal(
    ArchiveProposalSchema.safeParse({
      targetTrendId: "sample-origin-dance",
      baseTrendRevision: null,
      operations: [
        { type: "create_trend", trend: makeSampleTrend() },
        { type: "add_claim", claim: makeSampleTrend().claims[0] },
      ],
    }).success,
    false
  );
});

test("GitHub PR manifests restore an atomic proposal without trusting prose", () => {
  const proposal = {
    targetTrendId: "sample-origin-dance",
    baseTrendRevision: null,
    operations: [{ type: "create_trend" as const, trend: makeSampleTrend() }],
  };
  const body = [
    "A human-readable summary can change.",
    "<!-- firstseen-proposal",
    JSON.stringify({ version: 1, mode: "new", proposal }),
    "-->",
  ].join("\n");
  assert.deepEqual(parseGitHubSubmissionManifest(body), {
    version: 1,
    mode: "new",
    proposal,
  });
  assert.equal(parseGitHubSubmissionManifest("<!-- firstseen-proposal\n{}\n-->"), null);
});

test("SubmissionService refuses a GitHub merge when branch YAML diverges from its operations", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-github-proposal-"));
  const trendsDir = path.join(tmpDir, "trends");
  const storageDir = path.join(tmpDir, "store");
  fs.mkdirSync(trendsDir, { recursive: true });

  try {
    const candidate = makeSampleTrend({ id: "github-verified-trend" });
    let merged = false;
    const remote = {
      createPullRequest: async () => ({
        prNumber: 42,
        prUrl: "https://github.example/pull/42",
        branchName: "submission/fs-2026-abcd-github-verified-trend",
      }),
      listOpenSubmissionPrs: async () => [],
      readPullRequestTrend: async () => ({
        headSha: "verified-head-sha",
        trend: makeSampleTrend({
          id: candidate.id,
          summary: { en: "This branch was modified after the manifest was created." },
        }),
      }),
      mergePullRequest: async () => {
        merged = true;
      },
      closePullRequest: async () => undefined,
    };
    const store = new LocalSubmissionStore({ storageDir, trendsDir });
    const service = new SubmissionService({
      config,
      runtime: { getTrends: () => [], reloadArchive: () => undefined },
      repository: store,
      github: remote,
      probeFn: async (url) => ({
        url,
        ok: true,
        statusCategory: "reachable",
        statusCode: 200,
        checkedAt: "2026-11-30T00:00:00.000Z",
      }),
    });
    const submission = await service.createSubmission({
      mode: "new",
      proposal: proposalFor(null, candidate),
    });

    await assert.rejects(
      () => service.approveSubmission(submission.trackingId),
      (err: unknown) =>
        err instanceof SubmissionServiceError &&
        err.statusCode === 409 &&
        err.message.includes("no longer matches")
    );
    assert.equal(merged, false);
    assert.equal(store.getById(submission.trackingId)?.status, "pending");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("GitHubSubmissionAdapter rejects submission PRs that alter files beyond the target YAML", async () => {
  const fetchFn: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/pulls/42")) {
      return Response.json({ head: { sha: "head-sha" } });
    }
    if (url.endsWith("/pulls/42/files?per_page=100")) {
      return Response.json([
        { filename: "data/trends/github-verified-trend.yaml", status: "modified" },
        { filename: "README.md", status: "modified" },
      ]);
    }
    return new Response("unexpected request", { status: 500 });
  };
  const adapter = new GitHubSubmissionAdapter(
    { token: "test-token", owner: "firstseen", repo: "archive" },
    fetchFn
  );
  await assert.rejects(
    () => adapter.readPullRequestTrend(42, "github-verified-trend"),
    /must change only data\/trends\/github-verified-trend\.yaml/
  );
});

test("GitHubSubmissionAdapter binds a verified PR snapshot to its merge SHA", async () => {
  const candidate = makeSampleTrend({ id: "github-verified-trend" });
  let mergeBody: Record<string, unknown> | null = null;
  const fetchFn: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/pulls/42")) {
      return Response.json({ head: { sha: "verified-head-sha" } });
    }
    if (url.endsWith("/pulls/42/files?per_page=100")) {
      return Response.json([
        { filename: "data/trends/github-verified-trend.yaml", status: "modified" },
      ]);
    }
    if (url.includes("/contents/data/trends/github-verified-trend.yaml?ref=verified-head-sha")) {
      return Response.json({
        encoding: "base64",
        content: Buffer.from(JSON.stringify(candidate), "utf-8").toString("base64"),
      });
    }
    if (url.endsWith("/pulls/42/merge")) {
      mergeBody = JSON.parse(String(init?.body));
      return Response.json({ merged: true });
    }
    return new Response("unexpected request", { status: 500 });
  };
  const adapter = new GitHubSubmissionAdapter(
    { token: "test-token", owner: "firstseen", repo: "archive" },
    fetchFn
  );
  const snapshot = await adapter.readPullRequestTrend(42, candidate.id);
  assert.equal(snapshot.headSha, "verified-head-sha");
  assert.deepEqual(snapshot.trend, candidate);
  await adapter.mergePullRequest(42, snapshot.headSha);
  assert.deepEqual(mergeBody, { merge_method: "squash", sha: "verified-head-sha" });
});

test("SubmissionService composes independent atomic corrections on the latest archive revision", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-revision-"));
  const trendsDir = path.join(tmpDir, "trends");
  const storageDir = path.join(tmpDir, "store");
  fs.mkdirSync(trendsDir, { recursive: true });

  try {
    const original = makeSampleTrend();
    const firstRevision = makeSampleTrend({
      contents: [
        {
          ...original.contents[0],
          id: "c2",
          published: "2024-02-01",
          url: "https://www.instagram.com/reel/FirstEarlierTrace/",
        },
        original.contents[0],
      ],
    });
    const staleRevision = makeSampleTrend({
      contents: [
        {
          ...original.contents[0],
          id: "c3",
          published: "2024-02-15",
          url: "https://www.youtube.com/watch?v=staleTrace1",
        },
        original.contents[0],
      ],
    });
    let archive: Trend[] = [original];
    const store = new LocalSubmissionStore({ storageDir, trendsDir });
    const service = new SubmissionService({
      config,
      runtime: {
        getTrends: () => archive,
        reloadArchive: () => undefined,
      },
      repository: store,
      github: null,
      probeFn: async (url) => ({
        url,
        ok: true,
        statusCategory: "reachable",
        statusCode: 200,
        checkedAt: "2026-11-30T00:00:00.000Z",
      }),
    });

    const first = await service.createSubmission({
      mode: "earlier_trace",
      proposal: proposalFor(original, firstRevision),
    });
    const second = await service.createSubmission({
      mode: "earlier_trace",
      proposal: proposalFor(original, staleRevision),
    });

    await service.approveSubmission(first.trackingId);
    archive = [firstRevision]; // Models the archive reload after the first publication.

    const approvedSecond = await service.approveSubmission(second.trackingId);
    assert.equal(approvedSecond.status, "approved");
    const published = fs.readFileSync(
      path.join(trendsDir, "sample-origin-dance.yaml"),
      "utf-8"
    );
    assert.match(published, /FirstEarlierTrace/);
    assert.match(published, /staleTrace1/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("SubmissionService rejects an atomic operation when its target record changed", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-operation-conflict-"));
  const trendsDir = path.join(tmpDir, "trends");
  const storageDir = path.join(tmpDir, "store");
  fs.mkdirSync(trendsDir, { recursive: true });

  try {
    const original = makeSampleTrend();
    const firstEdit = makeSampleTrend({
      contents: [{ ...original.contents[0], account: "@first-correction" }],
    });
    const conflictingEdit = makeSampleTrend({
      contents: [{ ...original.contents[0], account: "@second-correction" }],
    });
    let archive: Trend[] = [original];
    const store = new LocalSubmissionStore({ storageDir, trendsDir });
    const service = new SubmissionService({
      config,
      runtime: { getTrends: () => archive, reloadArchive: () => undefined },
      repository: store,
      github: null,
      probeFn: async (url) => ({
        url,
        ok: true,
        statusCategory: "reachable",
        statusCode: 200,
        checkedAt: "2026-11-30T00:00:00.000Z",
      }),
    });

    const first = await service.createSubmission({
      mode: "correction",
      proposal: proposalFor(original, firstEdit),
    });
    const second = await service.createSubmission({
      mode: "correction",
      proposal: proposalFor(original, conflictingEdit),
    });

    await service.approveSubmission(first.trackingId);
    archive = [firstEdit];
    await assert.rejects(
      () => service.approveSubmission(second.trackingId),
      (err: unknown) =>
        err instanceof SubmissionServiceError &&
        err.statusCode === 409 &&
        err.message.includes("c1 record changed")
    );
    assert.equal(store.getById(second.trackingId)?.status, "pending");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("layperson contributeDraft helpers generate slugs, hydrate existing trends, and hide schema codes", () => {
  const taken = new Set(["danse-solaire"]);
  assert.equal(slugifyTrendName("Danse Solaire !", taken), "danse-solaire-2");
  assert.equal(slugifyTrendName("Café Été 2025"), "cafe-ete-2025");
  assert.equal(nextSequentialId("c", ["c1", "c2", "c4"]), "c5");

  const sample = makeSampleTrend();
  const payload = buildTrendJson(sample, config, {
    firstSeen: () => ({ id: "c1", published: "2024-03-10" }),
    pathToCountry: () => null,
    lineageConfidence: () => null,
    conflictingClaims: () => [],
    platformBridges: () => [],
    relatedTrends: () => [],
  });
  const earlierDraft = hydrateDraftFromTrend(payload, "earlier_trace", config);
  assert.equal(earlierDraft.trendId, "sample-origin-dance");
  assert.equal(earlierDraft.contents.length, 2);
  assert.equal(earlierDraft.focusedStepIndex, 0);
  assert.equal(earlierDraft.contents[0].id, "c2");
  assert.equal(earlierDraft.contents[0].published, "");

  const frStrings = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "locales", "fr.json"), "utf-8")
  ) as Record<string, string>;
  const diagnostics = buildHumanValidationDiagnostics(
    [
      {
        code: "V03",
        path: "names.en",
        message: "Missing required text",
        params: { field: "names" },
      },
      {
        code: "V09",
        path: "contents.0.url",
        message: "Invalid URL",
        params: { value: "bad" },
      },
    ],
    config,
    frStrings
  );
  assert.equal(diagnostics.length, 2);
  assert.equal(diagnostics[0].message, frStrings["contribute.human_err_trend_name"]);
  assert.ok(!diagnostics[0].message.includes("V03"));
  assert.ok(!diagnostics[1].message.includes("V09"));
});

test("oembedPreview resolves deterministic templates, official oEmbed/API endpoints, and short-circuits Meta/X", async () => {
  const ytProvider = resolvePreviewProvider(
    "https://youtu.be/dQw4w9WgXcQ",
    config.platforms
  );
  assert.deepEqual(ytProvider, {
    kind: "template",
    platformId: "youtube",
    thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
  });

  const tiktokProvider = resolvePreviewProvider(
    "https://www.tiktok.com/@creator/video/71234567890",
    config.platforms
  );
  assert.equal(tiktokProvider?.kind, "oembed");
  assert.equal(tiktokProvider?.platformId, "tiktok");

  const bskyProvider = resolvePreviewProvider(
    "https://bsky.app/profile/alice.bsky.social/post/3kabcdef123",
    config.platforms
  );
  assert.equal(bskyProvider?.kind, "api");
  assert.equal(bskyProvider?.platformId, "bluesky");
  if (bskyProvider?.kind === "api") {
    assert.ok(
      bskyProvider.endpoint.includes(
        encodeURIComponent("at://alice.bsky.social/app.bsky.feed.post/3kabcdef123")
      )
    );
  }

  for (const closedUrl of [
    "https://www.instagram.com/reel/C00000001/",
    "https://x.com/user/status/123456789",
    "https://www.facebook.com/watch/?v=999",
    "https://www.threads.net/@user/post/C999",
  ]) {
    let fetchCalled = false;
    const suggestion = await fetchPublicMediaPreview(closedUrl, config.platforms, {
      fetchFn: async () => {
        fetchCalled = true;
        throw new Error("Should not call outbound fetch for closed platform");
      },
    });
    assert.equal(fetchCalled, false);
    assert.equal(suggestion?.support, "manual_only");
    assert.equal(suggestion?.thumbnailUrl, null);
  }

  let fetchCount = 0;
  let currentTime = 1_000_000;
  const cache = new BoundedPreviewCache({ maxEntries: 2, ttlMs: 10_000 });
  const mockFetch = async () => {
    fetchCount += 1;
    return new Response(
      JSON.stringify({
        thumbnail_url: "https://p16-sign.tiktokcdn.com/obj/thumb.jpg",
        author_name: "@alice_dance",
        title: "Original routine",
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };

  const first = await fetchPublicMediaPreview(
    "https://www.tiktok.com/@alice_dance/video/71234567890?is_from_webapp=1",
    config.platforms,
    { fetchFn: mockFetch, cache, now: () => currentTime }
  );
  assert.deepEqual(first, {
    platformId: "tiktok",
    support: "oembed",
    thumbnailUrl: "https://p16-sign.tiktokcdn.com/obj/thumb.jpg",
    authorName: "@alice_dance",
    title: "Original routine",
    providerName: "TikTok",
  });
  assert.equal(fetchCount, 1);

  // Canonical URL cache hit avoids duplicate outbound request.
  const cached = await fetchPublicMediaPreview(
    "https://m.tiktok.com/@alice_dance/video/71234567890",
    config.platforms,
    { fetchFn: mockFetch, cache, now: () => currentTime + 500 }
  );
  assert.equal(cached?.thumbnailUrl, "https://p16-sign.tiktokcdn.com/obj/thumb.jpg");
  assert.equal(fetchCount, 1);

  // Expired entry re-fetches.
  await fetchPublicMediaPreview(
    "https://www.tiktok.com/@alice_dance/video/71234567890",
    config.platforms,
    { fetchFn: mockFetch, cache, now: () => currentTime + 15_000 }
  );
  assert.equal(fetchCount, 2);

  // Rejects non-HTTPS or private-IP thumbnail URLs from upstream JSON.
  assert.equal(
    parsePublicPreviewPayload("tiktok", "oembed", "TikTok", {
      thumbnail_url: "http://127.0.0.1/secret.jpg",
    }),
    null
  );

  // Extracts Bluesky media embed thumbnails cleanly.
  const bskyParsed = parsePublicPreviewPayload("bluesky", "api", "Bluesky", {
    thread: {
      post: {
        author: { handle: "creator.bsky.social" },
        record: { text: "First seen clip" },
        embed: {
          media: {
            images: [{ thumb: "https://cdn.bsky.app/img/feed_thumbnail/abc.jpeg" }],
          },
        },
      },
    },
  });
  assert.deepEqual(bskyParsed, {
    platformId: "bluesky",
    support: "api",
    thumbnailUrl: "https://cdn.bsky.app/img/feed_thumbnail/abc.jpeg",
    authorName: "@creator.bsky.social",
    title: "First seen clip",
    providerName: "Bluesky",
  });

  // Degrades cleanly to manual_only on upstream error or invalid JSON.
  const failedPreview = await fetchPublicMediaPreview(
    "https://vimeo.com/12345678",
    config.platforms,
    {
      fetchFn: async () => new Response("not-json", { status: 502 }),
      cache: new BoundedPreviewCache(),
    }
  );
  assert.deepEqual(failedPreview, {
    platformId: "vimeo",
    support: "manual_only",
    thumbnailUrl: null,
    providerName: "Vimeo",
  });
});

