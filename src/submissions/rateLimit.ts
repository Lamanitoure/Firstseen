export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface SlidingWindowLimiter {
  check(key: string, nowMs?: number): RateLimitResult;
  reset(): void;
}

export function createSlidingWindowLimiter(options: {
  windowMs: number;
  maxRequests: number;
}): SlidingWindowLimiter {
  const hits = new Map<string, number[]>();

  const pruneOld = (timestamps: number[], cutoff: number): number[] =>
    timestamps.filter((ts) => ts > cutoff);

  return {
    check(key: string, nowMs: number = Date.now()): RateLimitResult {
      const normalizedKey = key.trim() || "unknown";
      const cutoff = nowMs - options.windowMs;
      const existing = pruneOld(hits.get(normalizedKey) ?? [], cutoff);

      if (existing.length >= options.maxRequests) {
        const oldest = existing[0] ?? nowMs;
        const retryAfterSec = Math.max(
          1,
          Math.ceil((oldest + options.windowMs - nowMs) / 1000)
        );
        hits.set(normalizedKey, existing);
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec,
        };
      }

      existing.push(nowMs);
      hits.set(normalizedKey, existing);

      // Opportunistically sweep stale keys if map grows
      if (hits.size > 500) {
        for (const [entryKey, list] of hits.entries()) {
          const fresh = pruneOld(list, cutoff);
          if (fresh.length === 0) {
            hits.delete(entryKey);
          } else {
            hits.set(entryKey, fresh);
          }
        }
      }

      return {
        allowed: true,
        remaining: Math.max(0, options.maxRequests - existing.length),
        retryAfterSec: 0,
      };
    },
    reset(): void {
      hits.clear();
    },
  };
}
