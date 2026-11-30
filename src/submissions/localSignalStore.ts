import fs from "node:fs";
import path from "node:path";
import type { SignalRepository, SignalStatusUpdate } from "./repositories";
import type { SignalRecord } from "./types";

export class LocalSignalStore implements SignalRepository {
  private readonly storeDir: string;
  private readonly storeFilePath: string;

  constructor(options: { storageDir: string }) {
    this.storeDir = path.resolve(options.storageDir);
    const candidate = path.resolve(this.storeDir, "signals.json");
    if (!candidate.startsWith(this.storeDir + path.sep)) {
      throw new Error("Invalid signal store path");
    }
    this.storeFilePath = candidate;
  }

  private readAll(): SignalRecord[] {
    if (!fs.existsSync(this.storeFilePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.storeFilePath, "utf-8"));
      return Array.isArray(parsed) ? (parsed as SignalRecord[]) : [];
    } catch {
      return [];
    }
  }

  private writeAll(items: SignalRecord[]): void {
    fs.mkdirSync(this.storeDir, { recursive: true });
    const tempPath = path.resolve(
      this.storeDir,
      `signals.${process.pid}.${Date.now()}.tmp`
    );
    if (!tempPath.startsWith(this.storeDir + path.sep)) {
      throw new Error("Invalid temp signal store path");
    }
    fs.writeFileSync(tempPath, JSON.stringify(items, null, 2), "utf-8");
    fs.renameSync(tempPath, this.storeFilePath);
  }

  list(): SignalRecord[] {
    return this.readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getById(id: string): SignalRecord | null {
    return this.readAll().find((item) => item.id === id) ?? null;
  }

  save(signal: SignalRecord): SignalRecord {
    const items = this.readAll();
    const idx = items.findIndex((x) => x.id === signal.id);
    if (idx >= 0) {
      items[idx] = signal;
    } else {
      items.unshift(signal);
    }
    this.writeAll(items);
    return signal;
  }

  updateStatus(id: string, patch: SignalStatusUpdate): SignalRecord | null {
    const items = this.readAll();
    const idx = items.findIndex((x) => x.id === id);
    if (idx < 0) return null;
    const updated: SignalRecord = {
      ...items[idx],
      status: patch.status,
      reviewedAt: new Date().toISOString(),
      ...(patch.reviewNote?.trim() ? { reviewNote: patch.reviewNote.trim() } : {}),
      ...(patch.promotedSubmissionId
        ? { promotedSubmissionId: patch.promotedSubmissionId }
        : {}),
      ...(patch.promotedTrendId ? { promotedTrendId: patch.promotedTrendId } : {}),
    };
    items[idx] = updated;
    this.writeAll(items);
    return updated;
  }
}
