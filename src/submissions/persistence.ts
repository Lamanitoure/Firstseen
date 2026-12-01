import fs from "node:fs";
import path from "node:path";

export class PersistentStoreCorruptionError extends Error {
  constructor(filePath: string) {
    super(`Persistent store is invalid: ${filePath}`);
    this.name = "PersistentStoreCorruptionError";
  }
}

/** Reads an array store without turning damaged data into an empty queue. */
export function readPersistedArray<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    if (!Array.isArray(parsed)) throw new Error("Expected an array");
    return parsed as T[];
  } catch {
    throw new PersistentStoreCorruptionError(filePath);
  }
}

/** Keeps the last valid document beside the atomically replaced current store. */
export function writePersistedArray<T>(options: {
  storeDir: string;
  fileName: string;
  items: T[];
}): void {
  const { storeDir, fileName, items } = options;
  const targetPath = path.resolve(storeDir, fileName);
  if (!targetPath.startsWith(storeDir + path.sep)) {
    throw new Error("Invalid persistent store path");
  }

  fs.mkdirSync(storeDir, { recursive: true });
  if (fs.existsSync(targetPath)) {
    fs.copyFileSync(targetPath, `${targetPath}.bak`);
  }
  const tempPath = path.resolve(
    storeDir,
    `${fileName}.${process.pid}.${Date.now()}.tmp`
  );
  if (!tempPath.startsWith(storeDir + path.sep)) {
    throw new Error("Invalid temp persistent store path");
  }
  fs.writeFileSync(tempPath, JSON.stringify(items, null, 2), {
    encoding: "utf-8",
    mode: 0o600,
  });
  fs.renameSync(tempPath, targetPath);
}
