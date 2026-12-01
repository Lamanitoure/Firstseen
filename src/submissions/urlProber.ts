import dns from "node:dns/promises";
import net from "node:net";
import type { UrlCheckResult } from "./types";
import { requestPinnedUrl } from "./pinnedHttpClient";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

function parseIpv4Octets(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}

export function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().split("%")[0] ?? "";
  const kind = net.isIP(ip);
  if (kind === 0) return true;

  if (kind === 4) {
    const octets = parseIpv4Octets(ip);
    if (!octets) return true;
    const [a, b] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8 private
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
    if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  // IPv6 checks
  if (ip === "::" || ip === "::1") return true;
  if (ip.startsWith("::ffff:")) {
    const mapped = ip.slice("::ffff:".length);
    return isBlockedIpAddress(mapped);
  }
  // Link-local fe80::/10 -> fe80..febf
  if (/^fe[89ab][0-9a-f]:/.test(ip)) return true;
  // Unique local fc00::/7 -> fc.. or fd..
  if (/^f[cd][0-9a-f]{2}:/.test(ip)) return true;
  // Multicast ff00::/8
  if (ip.startsWith("ff")) return true;

  return false;
}

export function validateCheckableUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!host) return null;
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    return null;
  }
  if (net.isIP(host) !== 0 && isBlockedIpAddress(host)) {
    return null;
  }
  return parsed;
}

export interface ProbeOptions {
  timeoutMs?: number;
  maxRedirects?: number;
  lookupFn?: (hostname: string) => Promise<Array<{ address: string }>>;
  fetchFn?: typeof fetch;
}

export async function probeUrlReachability(
  rawUrl: string,
  options?: ProbeOptions
): Promise<UrlCheckResult> {
  const checkedAt = new Date().toISOString();
  const initial = validateCheckableUrl(rawUrl);
  if (!initial) {
    return {
      url: rawUrl,
      ok: false,
      statusCategory: net.isIP(extractHost(rawUrl)) !== 0 ? "blocked" : "invalid",
      statusCode: null,
      checkedAt,
    };
  }

  const timeoutMs = options?.timeoutMs ?? 5000;
  const maxRedirects = options?.maxRedirects ?? 3;
  const lookupFn =
    options?.lookupFn ?? ((hostname: string) => dns.lookup(hostname, { all: true }));
  const fetchFn = options?.fetchFn;

  let currentUrl = initial;
  let redirected = false;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const host = currentUrl.hostname.toLowerCase();
    let address: string;
    if (net.isIP(host) !== 0) {
      if (isBlockedIpAddress(host)) {
        return {
          url: rawUrl,
          ok: false,
          statusCategory: "blocked",
          statusCode: null,
          checkedAt,
        };
      }
      address = host;
    } else {
      let resolved: Array<{ address: string }>;
      try {
        resolved = await lookupFn(host);
      } catch {
        return {
          url: rawUrl,
          ok: false,
          statusCategory: "unreachable",
          statusCode: null,
          checkedAt,
        };
      }
      if (resolved.length === 0 || resolved.some((r) => isBlockedIpAddress(r.address))) {
        return {
          url: rawUrl,
          ok: false,
          statusCategory: "blocked",
          statusCode: null,
          checkedAt,
        };
      }
      address = resolved[0]!.address;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const commonInit: RequestInit = {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": "FirstSeen-LinkCheck/1.0 (+https://github.com/Lamanitoure/Firstseen)",
          accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        },
      };

      const request = async (method: "HEAD" | "GET") =>
        fetchFn
          ? fetchFn(currentUrl.toString(), { ...commonInit, method })
          : requestPinnedUrl({
              url: currentUrl,
              address,
              method,
              signal: controller.signal,
              headers: commonInit.headers as Record<string, string>,
            });

      let response = await request("HEAD");

      if (response.status === 405 || response.status === 501) {
        await response.body?.cancel();
        response = await request("GET");
      }

      const location = response.headers.get("location");
      await response.body?.cancel();

      if (response.status >= 300 && response.status < 400 && location) {
        if (hop === maxRedirects) {
          return {
            url: rawUrl,
            ok: false,
            statusCategory: "unreachable",
            statusCode: response.status,
            checkedAt,
          };
        }
        let nextParsed: URL | null = null;
        try {
          const resolvedLocation = new URL(location, currentUrl).toString();
          nextParsed = validateCheckableUrl(resolvedLocation);
        } catch {
          nextParsed = null;
        }
        if (!nextParsed) {
          return {
            url: rawUrl,
            ok: false,
            statusCategory: "blocked",
            statusCode: response.status,
            checkedAt,
          };
        }
        redirected = true;
        currentUrl = nextParsed;
        continue;
      }

      // 2xx or 3xx without location is reachable; 401/403/429 on social platforms often means live post behind login/rate-wall,
      // while 404/410/5xx means missing/broken.
      const isOk = response.status >= 200 && response.status < 400;
      return {
        url: rawUrl,
        ok: isOk,
        statusCategory: isOk ? (redirected ? "redirected" : "reachable") : "unreachable",
        statusCode: response.status,
        ...(redirected ? { finalUrl: currentUrl.toString() } : {}),
        checkedAt,
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      return {
        url: rawUrl,
        ok: false,
        statusCategory: isAbort ? "timeout" : "unreachable",
        statusCode: null,
        checkedAt,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    url: rawUrl,
    ok: false,
    statusCategory: "unreachable",
    statusCode: null,
    checkedAt,
  };
}

function extractHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return "";
  }
}
