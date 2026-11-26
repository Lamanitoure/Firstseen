import { loadConfig } from "../core/config";
import { loadRawTrendFiles } from "../core/loader";
import { validateTrendsCollection } from "../core/validator";

const args = new Set(process.argv.slice(2));
const includeFixtures =
  args.has("--include-fixtures") || process.env.FIRSTSEEN_FIXTURES === "1";

interface LinkCheckEntry {
  trendId: string;
  target: string;
  url: string;
  declaredAvailability?: string;
  httpStatus: number | null;
  ok: boolean;
  note?: string;
}

async function probeUrl(url: string): Promise<{ status: number | null; ok: boolean; note?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "FirstSeenLinkChecker/2.0" },
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "user-agent": "FirstSeenLinkChecker/2.0" },
      });
    }
    return { status: res.status, ok: res.ok };
  } catch (err) {
    return {
      status: null,
      ok: false,
      note: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  const config = loadConfig();
  const rawFiles = loadRawTrendFiles({ includeFixtures });
  const validated = validateTrendsCollection(
    rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
    config
  );

  if (!validated.valid) {
    console.error("Cannot check links: trend validation failed.");
    process.exit(1);
  }

  const results: LinkCheckEntry[] = [];
  for (const trend of validated.trends) {
    for (const content of trend.contents) {
      // Skip synthetic example.com fixture links unless explicitly requested
      if (content.url.includes("example.com") && !args.has("--check-example")) {
        results.push({
          trendId: trend.id,
          target: `content:${content.id}`,
          url: content.url,
          declaredAvailability: content.availability,
          httpStatus: null,
          ok: true,
          note: "skipped example.com fixture URL",
        });
        continue;
      }
      const probe = await probeUrl(content.url);
      results.push({
        trendId: trend.id,
        target: `content:${content.id}`,
        url: content.url,
        declaredAvailability: content.availability,
        httpStatus: probe.status,
        ok: probe.ok,
        note: probe.note,
      });
    }
  }

  for (const entry of results) {
    const statusLabel = entry.httpStatus !== null ? String(entry.httpStatus) : "SKIP/ERR";
    console.log(
      `${entry.ok ? "OK" : "WARN"} [${entry.trendId}/${entry.target}] ${statusLabel} ${entry.url}${entry.note ? ` (${entry.note})` : ""}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
