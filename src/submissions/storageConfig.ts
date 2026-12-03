import path from "node:path";

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}

/**
 * Every production deployment needs durable queue storage. GitHub preserves
 * pull requests, but private contributor tracking and signal state stay local.
 */
export function resolveSubmissionStorageDir(input: {
  rootDir: string;
  configuredDir?: string;
  nodeEnv?: string;
}): string {
  const configuredDir = clean(input.configuredDir);
  if (configuredDir) return path.resolve(configuredDir);

  if (input.nodeEnv === "production") {
    throw new Error(
      "FIRSTSEEN_STORAGE_DIR is required for durable moderation storage in production."
    );
  }

  return path.join(input.rootDir, ".firstseen-data");
}

export type ResolvedStorageBackend =
  | {
      mode: "postgres";
      databaseUrl: string;
      fallbackDir: string;
    }
  | {
      mode: "local";
      storageDir: string;
    };

export function resolveStorageBackend(input: {
  rootDir: string;
  databaseUrl?: string;
  configuredDir?: string;
  nodeEnv?: string;
}): ResolvedStorageBackend {
  const databaseUrl = clean(input.databaseUrl);
  const configuredDir = clean(input.configuredDir);

  if (databaseUrl) {
    return {
      mode: "postgres",
      databaseUrl,
      fallbackDir: configuredDir
        ? path.resolve(configuredDir)
        : path.join(input.rootDir, ".firstseen-data"),
    };
  }

  return {
    mode: "local",
    storageDir: resolveSubmissionStorageDir({
      rootDir: input.rootDir,
      configuredDir,
      nodeEnv: input.nodeEnv,
    }),
  };
}
