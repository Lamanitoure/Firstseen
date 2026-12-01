import path from "node:path";

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}

/**
 * Local queues need an explicitly mounted directory in production. GitHub mode
 * retains the review source of truth remotely, so its local cache can use the
 * development default.
 */
export function resolveSubmissionStorageDir(input: {
  rootDir: string;
  configuredDir?: string;
  nodeEnv?: string;
  githubConfigured: boolean;
}): string {
  const configuredDir = clean(input.configuredDir);
  if (configuredDir) return path.resolve(configuredDir);

  if (input.nodeEnv === "production" && !input.githubConfigured) {
    throw new Error(
      "FIRSTSEEN_STORAGE_DIR is required for local submission storage in production."
    );
  }

  return path.join(input.rootDir, ".firstseen-data");
}
