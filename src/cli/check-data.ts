import { loadConfig } from "../core/config";
import { loadRawTrendFiles } from "../core/loader";
import { validateTrendsCollection } from "../core/validator";

const args = new Set(process.argv.slice(2));
const includeFixtures =
  args.has("--include-fixtures") || process.env.FIRSTSEEN_FIXTURES === "1";

const config = loadConfig();
const rawFiles = loadRawTrendFiles({ includeFixtures });

if (rawFiles.length === 0) {
  console.log(
    includeFixtures
      ? "No trend files found in data/trends/."
      : "No non-fixture trend files found (pass --include-fixtures to validate fixtures)."
  );
  process.exit(0);
}

const result = validateTrendsCollection(
  rawFiles.map((f) => ({ fileName: f.fileName, data: f.data })),
  config
);

if (!result.valid) {
  console.error(`Validation failed with ${result.issues.length} issue(s):`);
  for (const issue of result.issues) {
    const location = [issue.file, issue.path].filter(Boolean).join(":");
    console.error(`  [${issue.code}] ${location || "(root)"} — ${issue.message}`);
  }
  process.exit(1);
}

console.log(
  `Validated ${result.trends.length} trend file(s) with 0 errors (fixtures=${includeFixtures}).`
);
