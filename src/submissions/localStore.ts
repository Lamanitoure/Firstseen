import fs from "node:fs";
import path from "node:path";
import { ID_REGEX } from "../schema/trend.schema";
import { ArchiveProposalSchema } from "./proposal";
import type { SubmissionRepository } from "./repositories";
import type { StoredSubmission, SubmissionStatus } from "./types";

export class LocalSubmissionStore implements SubmissionRepository {
  private readonly storeDir: string;
  private readonly storeFilePath: string;
  private readonly trendsDir: string;

  constructor(options: { storageDir: string; trendsDir: string }) {
    this.storeDir = path.resolve(options.storageDir);
    const candidate = path.resolve(this.storeDir, "submissions.json");
    if (!candidate.startsWith(this.storeDir + path.sep)) {
      throw new Error("Invalid submission store path");
    }
    this.storeFilePath = candidate;
    this.trendsDir = path.resolve(options.trendsDir);
  }

  private migrateRecord(record: unknown): StoredSubmission | null {
    if (!record || typeof record !== "object") return null;
    const legacy = record as Record<string, unknown>;
    if (typeof legacy.id !== "string" || typeof legacy.targetTrendId !== "string") {
      return null;
    }
    if (legacy.proposal) return legacy as unknown as StoredSubmission;

    const proposal = ArchiveProposalSchema.safeParse({
      targetTrendId: legacy.targetTrendId,
      baseTrendRevision: legacy.baseTrendRevision ?? null,
      operations: legacy.operations,
    });
    if (proposal.success) {
      const { candidate: _candidate, yaml: _yaml, operations: _operations, baseTrendRevision: _revision, ...rest } = legacy;
      return { ...rest, proposal: proposal.data } as unknown as StoredSubmission;
    }

    if (legacy.candidate && typeof legacy.candidate === "object") {
      const { candidate, yaml: _yaml, operations: _operations, baseTrendRevision: _revision, ...rest } = legacy;
      return {
        ...rest,
        legacyCandidate: candidate as StoredSubmission["legacyCandidate"],
      } as StoredSubmission;
    }
    return null;
  }

  private readAll(): StoredSubmission[] {
    if (!fs.existsSync(this.storeFilePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.storeFilePath, "utf-8"));
      return Array.isArray(parsed)
        ? parsed
            .map((record) => this.migrateRecord(record))
            .filter((record): record is StoredSubmission => record !== null)
        : [];
    } catch {
      return [];
    }
  }

  private writeAll(items: StoredSubmission[]): void {
    fs.mkdirSync(this.storeDir, { recursive: true });
    const tempPath = path.resolve(
      this.storeDir,
      `submissions.${process.pid}.${Date.now()}.tmp`
    );
    if (!tempPath.startsWith(this.storeDir + path.sep)) {
      throw new Error("Invalid temp submission path");
    }
    fs.writeFileSync(tempPath, JSON.stringify(items, null, 2), "utf-8");
    fs.renameSync(tempPath, this.storeFilePath);
  }

  list(): StoredSubmission[] {
    return this.readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getById(id: string): StoredSubmission | null {
    return this.readAll().find((item) => item.id === id) ?? null;
  }

  save(submission: StoredSubmission): StoredSubmission {
    const items = this.readAll();
    const idx = items.findIndex((x) => x.id === submission.id);
    if (idx >= 0) {
      items[idx] = submission;
    } else {
      items.unshift(submission);
    }
    this.writeAll(items);
    return submission;
  }

  updateStatus(
    id: string,
    status: SubmissionStatus,
    reviewNote?: string
  ): StoredSubmission | null {
    const items = this.readAll();
    const idx = items.findIndex((x) => x.id === id);
    if (idx < 0) return null;
    const updated: StoredSubmission = {
      ...items[idx],
      status,
      reviewedAt: new Date().toISOString(),
      ...(reviewNote?.trim() ? { reviewNote: reviewNote.trim() } : {}),
    };
    items[idx] = updated;
    this.writeAll(items);
    return updated;
  }

  writeApprovedTrendYaml(trendId: string, yamlContent: string): string {
    if (!ID_REGEX.test(trendId)) {
      throw new Error(`Invalid trend ID for file export: ${trendId}`);
    }
    const targetPath = path.resolve(this.trendsDir, `${trendId}.yaml`);
    if (!targetPath.startsWith(this.trendsDir + path.sep)) {
      throw new Error("Path traversal blocked while writing trend YAML");
    }
    fs.mkdirSync(this.trendsDir, { recursive: true });
    fs.writeFileSync(targetPath, yamlContent, "utf-8");
    return targetPath;
  }
}
