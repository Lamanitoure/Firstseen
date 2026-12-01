export interface ModerationRuntimeConfig {
  adminSecret?: string;
  sessionSecret?: string;
  allowInitialSetup: boolean;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}

/** Limits convenience setup to local development. Public production must be configured first. */
export function resolveModerationRuntimeConfig(input: {
  nodeEnv?: string;
  adminSecret?: string;
  sessionSecret?: string;
}): ModerationRuntimeConfig {
  const adminSecret = clean(input.adminSecret);
  const sessionSecret = clean(input.sessionSecret);
  const isProduction = input.nodeEnv === "production";

  if (isProduction && !adminSecret) {
    throw new Error("MODERATION_ADMIN_SECRET is required in production.");
  }
  if (isProduction && !sessionSecret) {
    throw new Error("MODERATION_SESSION_SECRET is required in production.");
  }

  return {
    ...(adminSecret ? { adminSecret } : {}),
    ...(sessionSecret ? { sessionSecret } : {}),
    allowInitialSetup: !isProduction,
  };
}
