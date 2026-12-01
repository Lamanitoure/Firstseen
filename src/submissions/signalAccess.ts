import crypto from "node:crypto";

const TOKEN_BYTES = 32;

export function createSignalAccessToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashSignalAccessToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function matchesSignalAccessToken(token: string, expectedHash?: string): boolean {
  if (!expectedHash || !/^[a-f0-9]{64}$/.test(expectedHash)) return false;
  const actual = Buffer.from(hashSignalAccessToken(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return crypto.timingSafeEqual(actual, expected);
}
