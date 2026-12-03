import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { ID_REGEX } from "../schema/trend.schema";
import type {
  SignalRepository,
  SignalStatusUpdate,
  SubmissionRepository,
} from "./repositories";
import type { SignalRecord, StoredSubmission, SubmissionStatus } from "./types";

export interface SqlQueryResult<R = Record<string, unknown>> {
  rows: R[];
}

export interface SqlQueryable {
  query<R = Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<SqlQueryResult<R>>;
}

export function createPostgresPool(databaseUrl: string): Pool {
  const rejectUnauthorized =
    process.env.PG_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase() !== "false";
  const sslModeMatch = /[?&]sslmode=([^&]+)/i.exec(databaseUrl);
  const sslMode = sslModeMatch?.[1]?.toLowerCase();
  const forceSsl = process.env.PG_SSL?.trim().toLowerCase() === "true";

  const useSsl =
    forceSsl ||
    (sslMode !== undefined && sslMode !== "disable");

  return new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...(useSsl ? { ssl: { rejectUnauthorized } } : {}),
  });
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS firstseen_submissions (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  target_trend_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  data JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_firstseen_submissions_status_created
  ON firstseen_submissions (status, created_at DESC);

CREATE TABLE IF NOT EXISTS firstseen_signals (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  data JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_firstseen_signals_status_created
  ON firstseen_signals (status, created_at DESC);

CREATE TABLE IF NOT EXISTS firstseen_published_trends (
  trend_id TEXT PRIMARY KEY,
  yaml_content TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export async function ensurePostgresSubmissionSchema(
  db: SqlQueryable
): Promise<void> {
  await db.query(SCHEMA_SQL);
}

function resolveConfinedTrendPath(trendsDir: string, trendId: string): string {
  if (!ID_REGEX.test(trendId)) {
    throw new Error(`Invalid trend ID for file export: ${trendId}`);
  }
  const baseDir = path.resolve(trendsDir);
  const targetPath = path.resolve(baseDir, `${trendId}.yaml`);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    throw new Error("Path traversal blocked while writing trend YAML");
  }
  return targetPath;
}

export class PostgresSubmissionStore implements SubmissionRepository {
  private readonly db: SqlQueryable;
  private readonly trendsDir: string;
  private schemaReady: Promise<void> | null = null;

  constructor(options: { db: SqlQueryable; trendsDir: string }) {
    this.db = options.db;
    this.trendsDir = path.resolve(options.trendsDir);
  }

  private ensureReady(): Promise<void> {
    if (!this.schemaReady) {
      this.schemaReady = ensurePostgresSubmissionSchema(this.db).catch((err) => {
        this.schemaReady = null;
        throw err;
      });
    }
    return this.schemaReady;
  }

  async list(): Promise<StoredSubmission[]> {
    await this.ensureReady();
    const res = await this.db.query<{ data: StoredSubmission }>(
      "SELECT data FROM firstseen_submissions ORDER BY created_at DESC"
    );
    return res.rows.map((row) => row.data);
  }

  async getById(id: string): Promise<StoredSubmission | null> {
    await this.ensureReady();
    const res = await this.db.query<{ data: StoredSubmission }>(
      "SELECT data FROM firstseen_submissions WHERE id = $1 LIMIT 1",
      [id]
    );
    return res.rows[0]?.data ?? null;
  }

  async save(submission: StoredSubmission): Promise<StoredSubmission> {
    await this.ensureReady();
    await this.db.query(
      `INSERT INTO firstseen_submissions (id, status, target_trend_id, created_at, data)
       VALUES ($1, $2, $3, $4::timestamptz, $5::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         target_trend_id = EXCLUDED.target_trend_id,
         data = EXCLUDED.data`,
      [
        submission.id,
        submission.status,
        submission.targetTrendId,
        submission.createdAt,
        JSON.stringify(submission),
      ]
    );
    return submission;
  }

  async updateStatus(
    id: string,
    status: SubmissionStatus,
    reviewNote?: string
  ): Promise<StoredSubmission | null> {
    await this.ensureReady();
    const existing = await this.getById(id);
    if (!existing) return null;

    const updated: StoredSubmission = {
      ...existing,
      status,
      reviewedAt: new Date().toISOString(),
      ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}),
    };
    await this.save(updated);
    return updated;
  }

  async writeApprovedTrendYaml(
    trendId: string,
    yamlContent: string
  ): Promise<string> {
    await this.ensureReady();
    const targetPath = resolveConfinedTrendPath(this.trendsDir, trendId);
    await this.db.query(
      `INSERT INTO firstseen_published_trends (trend_id, yaml_content, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (trend_id) DO UPDATE SET
         yaml_content = EXCLUDED.yaml_content,
         updated_at = NOW()`,
      [trendId, yamlContent]
    );
    fs.mkdirSync(this.trendsDir, { recursive: true });
    fs.writeFileSync(targetPath, yamlContent, "utf-8");
    return targetPath;
  }

  async syncPublishedTrendsToDisk(): Promise<number> {
    await this.ensureReady();
    const res = await this.db.query<{ trend_id: string; yaml_content: string }>(
      "SELECT trend_id, yaml_content FROM firstseen_published_trends ORDER BY updated_at ASC"
    );
    if (res.rows.length === 0) return 0;

    fs.mkdirSync(this.trendsDir, { recursive: true });
    let synced = 0;
    for (const row of res.rows) {
      if (!ID_REGEX.test(row.trend_id)) continue;
      const targetPath = resolveConfinedTrendPath(this.trendsDir, row.trend_id);
      fs.writeFileSync(targetPath, row.yaml_content, "utf-8");
      synced += 1;
    }
    return synced;
  }
}

export class PostgresSignalStore implements SignalRepository {
  private readonly db: SqlQueryable;
  private schemaReady: Promise<void> | null = null;

  constructor(options: { db: SqlQueryable }) {
    this.db = options.db;
  }

  private ensureReady(): Promise<void> {
    if (!this.schemaReady) {
      this.schemaReady = ensurePostgresSubmissionSchema(this.db).catch((err) => {
        this.schemaReady = null;
        throw err;
      });
    }
    return this.schemaReady;
  }

  async list(): Promise<SignalRecord[]> {
    await this.ensureReady();
    const res = await this.db.query<{ data: SignalRecord }>(
      "SELECT data FROM firstseen_signals ORDER BY created_at DESC"
    );
    return res.rows.map((row) => row.data);
  }

  async getById(id: string): Promise<SignalRecord | null> {
    await this.ensureReady();
    const res = await this.db.query<{ data: SignalRecord }>(
      "SELECT data FROM firstseen_signals WHERE id = $1 LIMIT 1",
      [id]
    );
    return res.rows[0]?.data ?? null;
  }

  async save(signal: SignalRecord): Promise<SignalRecord> {
    await this.ensureReady();
    await this.db.query(
      `INSERT INTO firstseen_signals (id, status, created_at, data)
       VALUES ($1, $2, $3::timestamptz, $4::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         data = EXCLUDED.data`,
      [signal.id, signal.status, signal.createdAt, JSON.stringify(signal)]
    );
    return signal;
  }

  async updateStatus(
    id: string,
    patch: SignalStatusUpdate
  ): Promise<SignalRecord | null> {
    await this.ensureReady();
    const existing = await this.getById(id);
    if (!existing) return null;

    const updated: SignalRecord = {
      ...existing,
      status: patch.status,
      reviewedAt: new Date().toISOString(),
      ...(patch.reviewNote?.trim() ? { reviewNote: patch.reviewNote.trim() } : {}),
      ...(patch.promotedSubmissionId
        ? { promotedSubmissionId: patch.promotedSubmissionId }
        : {}),
      ...(patch.promotedTrendId ? { promotedTrendId: patch.promotedTrendId } : {}),
    };
    await this.save(updated);
    return updated;
  }
}
