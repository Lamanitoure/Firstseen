import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ModerationAuthStatus } from "./types";

interface StoredAdminCredential {
  salt: string;
  hash: string;
  claimedAt: string;
}

export class ModerationAuthManager {
  private readonly authFilePath: string;
  private readonly sessionSecret: Buffer;
  private readonly envPasscode: string;
  private readonly allowInitialSetup: boolean;

  constructor(options: {
    storageDir: string;
    envPasscode?: string;
    sessionKey?: string;
    allowInitialSetup?: boolean;
  }) {
    const baseDir = path.resolve(options.storageDir);
    const candidate = path.resolve(baseDir, "moderation-auth.json");
    if (!candidate.startsWith(baseDir + path.sep)) {
      throw new Error("Invalid moderation auth file path");
    }
    this.authFilePath = candidate;
    this.envPasscode = (options.envPasscode ?? "").trim();
    const rawKey = (options.sessionKey ?? "").trim();
    this.sessionSecret = rawKey
      ? crypto.createHash("sha256").update(rawKey).digest()
      : crypto.randomBytes(32);
    this.allowInitialSetup = options.allowInitialSetup ?? true;
  }

  private readClaimedCredential(): StoredAdminCredential | null {
    if (!fs.existsSync(this.authFilePath)) return null;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.authFilePath, "utf-8")
      ) as Partial<StoredAdminCredential>;
      if (
        typeof parsed.salt === "string" &&
        typeof parsed.hash === "string" &&
        parsed.salt.length > 0 &&
        parsed.hash.length > 0
      ) {
        return {
          salt: parsed.salt,
          hash: parsed.hash,
          claimedAt: parsed.claimedAt ?? "",
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  getStatus(): ModerationAuthStatus {
    if (this.envPasscode.length > 0) {
      return { configured: true, authSource: "env" };
    }
    if (this.readClaimedCredential()) {
      return { configured: true, authSource: "claimed" };
    }
    return { configured: false, authSource: "unclaimed" };
  }

  claimInitialPasscode(passcode: string): { ok: boolean; error?: string } {
    if (!this.allowInitialSetup) {
      return { ok: false, error: "setup_disabled" };
    }
    const status = this.getStatus();
    if (status.configured) {
      return { ok: false, error: "already_configured" };
    }
    const trimmed = passcode.trim();
    if (trimmed.length < 8) {
      return { ok: false, error: "passcode_too_short" };
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(trimmed, salt, 64).toString("hex");
    const payload: StoredAdminCredential = {
      salt,
      hash: derived,
      claimedAt: new Date().toISOString(),
    };
    fs.mkdirSync(path.dirname(this.authFilePath), { recursive: true });
    fs.writeFileSync(this.authFilePath, JSON.stringify(payload, null, 2), {
      encoding: "utf-8",
      mode: 0o600,
    });
    return { ok: true };
  }

  verifyPasscode(passcode: string): boolean {
    const candidate = passcode.trim();
    if (!candidate) return false;

    if (this.envPasscode.length > 0) {
      const a = crypto.createHash("sha256").update(candidate).digest();
      const b = crypto.createHash("sha256").update(this.envPasscode).digest();
      return crypto.timingSafeEqual(a, b);
    }

    const stored = this.readClaimedCredential();
    if (!stored) return false;
    const derived = crypto.scryptSync(candidate, stored.salt, 64);
    const expected = Buffer.from(stored.hash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  issueToken(ttlMs: number = 24 * 60 * 60 * 1000): string {
    const payload = Buffer.from(
      JSON.stringify({
        role: "moderator",
        exp: Date.now() + ttlMs,
        nonce: crypto.randomBytes(8).toString("hex"),
      }),
      "utf-8"
    ).toString("base64url");
    const sig = crypto
      .createHmac("sha256", this.sessionSecret)
      .update(payload)
      .digest("base64url");
    return `${payload}.${sig}`;
  }

  verifyBearerToken(authHeader: string | undefined): boolean {
    if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
    const token = authHeader.slice("Bearer ".length).trim();
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64) return false;

    const expectedSig = crypto
      .createHmac("sha256", this.sessionSecret)
      .update(payloadB64)
      .digest();
    const actualSig = Buffer.from(sigB64, "base64url");
    if (actualSig.length !== expectedSig.length) return false;
    if (!crypto.timingSafeEqual(actualSig, expectedSig)) return false;

    try {
      const parsed = JSON.parse(
        Buffer.from(payloadB64, "base64url").toString("utf-8")
      ) as { role?: string; exp?: number };
      return (
        parsed.role === "moderator" &&
        typeof parsed.exp === "number" &&
        parsed.exp > Date.now()
      );
    } catch {
      return false;
    }
  }
}
