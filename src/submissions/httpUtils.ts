import type { Request } from "express";
import type { ContributionMode, SubmissionOrigin } from "./types";

export function resolveClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

export function parseContributionMode(raw: unknown): ContributionMode {
  if (raw === "correction" || raw === "earlier_trace") return raw;
  return "new";
}

export function parseSubmissionOrigin(raw: unknown): SubmissionOrigin {
  return raw === "agent" ? "agent" : "human";
}
