import crypto from "node:crypto";
import type { Trend } from "../schema/trend.schema";

type CanonicalValue = null | boolean | number | string | CanonicalValue[] | {
  [key: string]: CanonicalValue;
};

/**
 * Produces a stable revision for an archive record. Object keys are sorted so
 * the revision represents its data, not the order in which JavaScript happened
 * to enumerate fields.
 */
function canonicalize(value: unknown): CanonicalValue {
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "number" ||
    typeof value === "string"
  ) {
    return value;
  }
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, canonicalize(nested)])
    );
  }
  throw new TypeError("Trend revisions only support JSON-compatible values");
}

export function calculateTrendRevision(trend: Trend): string {
  const canonical = JSON.stringify(canonicalize(trend));
  return crypto.createHash("sha256").update(canonical).digest("hex");
}
