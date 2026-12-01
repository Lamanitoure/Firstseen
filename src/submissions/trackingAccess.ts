import crypto from "node:crypto";

const TOKEN_BYTES = 32;

/** Creates the one-time capability embedded in a contributor's private status link. */
export function createTrackingAccessToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString("base64url");
}

/** Stores only a hash, so a persisted queue cannot reveal a contributor's link. */
export function hashTrackingAccessToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function matchesTrackingAccessToken(token: string, expectedHash?: string): boolean {
  if (!expectedHash || !/^[a-f0-9]{64}$/.test(expectedHash)) return false;
  const actual = Buffer.from(hashTrackingAccessToken(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return crypto.timingSafeEqual(actual, expected);
}
