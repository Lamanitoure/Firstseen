import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  PostgresSignalStore,
  PostgresSubmissionStore,
  type SqlQueryResult,
  type SqlQueryable,
} from "../src/submissions/postgresStore";
import { resolveStorageBackend } from "../src/submissions/storageConfig";
import type { SignalRecord, StoredSubmission } from "../src/submissions/types";

class InMemorySqlPool implements SqlQueryable {
  readonly queries: Array<{ text: string; values?: unknown[] }> = [];
  readonly submissions = new Map<string, StoredSubmission>();
  readonly signals = new Map<string, SignalRecord>();
  readonly publishedTrends = new Map<string, { yaml: string; updatedAt: number }>();
  private seq = 0;

  async query<R = Record<string, unknown>>(
    text: string,
    values: unknown[] = []
  ): Promise<SqlQueryResult<R>> {
    this.queries.push({ text, values });
    const normalized = text.replace(/\s+/g, " ").trim();

    if (normalized.startsWith("CREATE TABLE IF NOT EXISTS")) {
      return { rows: [] };
    }
    if (normalized.startsWith("SELECT data FROM firstseen_submissions ORDER BY")) {
      const rows = Array.from(this.submissions.values())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((data) => ({ data }) as unknown as R);
      return { rows };
    }
    if (normalized.startsWith("SELECT data FROM firstseen_submissions WHERE id = $1")) {
      const found = this.submissions.get(String(values[0]));
      return { rows: found ? ([{ data: found }] as unknown as R[]) : [] };
    }
    if (normalized.startsWith("INSERT INTO firstseen_submissions")) {
      const parsed = JSON.parse(String(values[4])) as StoredSubmission;
      this.submissions.set(String(values[0]), parsed);
      return { rows: [] };
    }
    if (normalized.startsWith("INSERT INTO firstseen_published_trends")) {
      this.seq += 1;
      this.publishedTrends.set(String(values[0]), {
        yaml: String(values[1]),
        updatedAt: this.seq,
      });
      return { rows: [] };
    }
    if (normalized.startsWith("SELECT trend_id, yaml_content FROM firstseen_published_trends")) {
      const rows = Array.from(this.publishedTrends.entries())
        .sort((a, b) => a[1].updatedAt - b[1].updatedAt)
        .map(([trend_id, entry]) => ({
          trend_id,
          yaml_content: entry.yaml,
        })) as unknown as R[];
      return { rows };
    }
    if (normalized.startsWith("SELECT data FROM firstseen_signals ORDER BY")) {
      const rows = Array.from(this.signals.values())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((data) => ({ data }) as unknown as R);
      return { rows };
    }
    if (normalized.startsWith("SELECT data FROM firstseen_signals WHERE id = $1")) {
      const found = this.signals.get(String(values[0]));
      return { rows: found ? ([{ data: found }] as unknown as R[]) : [] };
    }
    if (normalized.startsWith("INSERT INTO firstseen_signals")) {
      const parsed = JSON.parse(String(values[3])) as SignalRecord;
      this.signals.set(String(values[0]), parsed);
      return { rows: [] };
    }

    throw new Error(`Unexpected SQL query in test: ${normalized}`);
  }
}

test("resolveStorageBackend switches cleanly between PostgreSQL (Neon) and local storage", () => {
  const pgProd = resolveStorageBackend({
    rootDir: "/app",
    databaseUrl: "postgresql://user:pass@ep-cool-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require",
    nodeEnv: "production",
  });
  assert.equal(pgProd.mode, "postgres");
  assert.equal(pgProd.fallbackDir, "/app/.firstseen-data");

  const localDev = resolveStorageBackend({
    rootDir: "/app",
    nodeEnv: "development",
  });
  assert.deepEqual(localDev, {
    mode: "local",
    storageDir: "/app/.firstseen-data",
  });

  assert.throws(
    () =>
      resolveStorageBackend({
        rootDir: "/app",
        nodeEnv: "production",
      }),
    /FIRSTSEEN_STORAGE_DIR/
  );
});

test("PostgresSubmissionStore & PostgresSignalStore persist records, use parameterized SQL, and hydrate approved YAML", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-pg-"));
  const trendsDir = path.join(tmpDir, "trends");
  const pool = new InMemorySqlPool();

  try {
    const subStore = new PostgresSubmissionStore({ db: pool, trendsDir });
    const sigStore = new PostgresSignalStore({ db: pool });

    const sampleSignal: SignalRecord = {
      id: "SIG-2026-AA11",
      mode: "new_trend",
      trendTitle: "Sample Trend",
      evidenceUrl: "https://example.com/clip/1",
      canonicalUrl: "example.com/clip/1",
      platform: "web",
      note: "First public trace",
      locale: "en",
      origin: "human",
      urlCheck: {
        url: "https://example.com/clip/1",
        ok: true,
        statusCategory: "reachable",
        statusCode: 200,
        checkedAt: "2026-12-03T00:00:00.000Z",
      },
      matchedTrendIds: [],
      status: "pending",
      provider: "local",
      createdAt: "2026-12-03T00:00:00.000Z",
    };

    await sigStore.save(sampleSignal);
    assert.equal((await sigStore.list()).length, 1);
    const updatedSignal = await sigStore.updateStatus(sampleSignal.id, {
      status: "promoted",
      promotedSubmissionId: "FS-2026-BB22",
      promotedTrendId: "sample-trend",
    });
    assert.equal(updatedSignal?.status, "promoted");
    assert.equal((await sigStore.getById(sampleSignal.id))?.promotedTrendId, "sample-trend");

    const sampleSub: StoredSubmission = {
      id: "FS-2026-BB22",
      mode: "new",
      targetTrendId: "sample-trend",
      trendTitle: "Sample Trend",
      summary: {
        mode: "new",
        trendId: "sample-trend",
        trendTitle: "Sample Trend",
        addedSteps: [],
        modifiedSteps: [],
        removedSteps: [],
        earliestBefore: null,
        earliestAfter: "2026-12-01",
        isEarlierTrace: false,
        changedFields: ["created"],
      },
      urlChecks: [],
      status: "pending",
      provider: "local",
      createdAt: "2026-12-03T01:00:00.000Z",
    };

    await subStore.save(sampleSub);
    assert.equal((await subStore.getById(sampleSub.id))?.trendTitle, "Sample Trend");
    const approved = await subStore.updateStatus(sampleSub.id, "approved", "LGTM");
    assert.equal(approved?.status, "approved");

    const writtenPath = await subStore.writeApprovedTrendYaml("sample-trend", "id: sample-trend\n");
    assert.equal(fs.existsSync(writtenPath), true);

    await assert.rejects(
      () => subStore.writeApprovedTrendYaml("../escape", "id: evil\n"),
      /Invalid trend ID/
    );

    // Simulate ephemeral container restart: wipe trendsDir and re-sync from Postgres
    fs.rmSync(trendsDir, { recursive: true, force: true });
    const coldStore = new PostgresSubmissionStore({ db: pool, trendsDir });
    const synced = await coldStore.syncPublishedTrendsToDisk();
    assert.equal(synced, 1);
    assert.equal(
      fs.readFileSync(path.join(trendsDir, "sample-trend.yaml"), "utf-8"),
      "id: sample-trend\n"
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
