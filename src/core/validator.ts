import type { AppConfig } from "../schema/config.schema";
import { TrendSchema, type Trend } from "../schema/trend.schema";
import { isValidIsoCountry } from "./iso";
import { normalizeUrl } from "./normalize";

export interface ValidationIssue {
  code: string;
  path: string;
  message: string;
  file?: string;
}

export interface ValidateTrendResult {
  valid: boolean;
  trend: Trend | null;
  issues: ValidationIssue[];
}

function mapZodPathToCode(pathParts: PropertyKey[]): string {
  const joined = pathParts.map(String).join(".");
  if (joined === "id" || joined === "kind") return "V02";
  if (joined.startsWith("names") || joined.startsWith("summary")) return "V03";
  if (joined === "contents") return "V15";
  if (joined.includes("published") || joined.includes("date_precision") || joined.includes("retrieved")) {
    return "V07";
  }
  if (joined.includes("country")) return "V08";
  if (
    joined.endsWith(".url") ||
    joined.includes("archive_url") ||
    joined.includes("identity_source") ||
    joined.includes("media.") ||
    joined.includes("sources")
  ) {
    return "V09";
  }
  if (joined.includes("availability")) return "V17";
  if (joined.includes("certainty")) return "V10";
  if (joined.startsWith("claims")) return "V14";
  return "V01";
}

function detectDerivationCycle(
  contents: Array<{ id: string; derives_from: Array<{ id: string }> }>
): string[] | null {
  const adj = new Map<string, string[]>();
  for (const item of contents) {
    adj.set(
      item.id,
      item.derives_from.map((edge) => edge.id)
    );
  }

  const state = new Map<string, "visiting" | "visited">();
  const stack: string[] = [];

  const dfs = (nodeId: string): string[] | null => {
    state.set(nodeId, "visiting");
    stack.push(nodeId);
    for (const parentId of adj.get(nodeId) ?? []) {
      if (!adj.has(parentId)) continue;
      const parentState = state.get(parentId);
      if (parentState === "visiting") {
        const cycleStart = stack.indexOf(parentId);
        return [...stack.slice(cycleStart), parentId];
      }
      if (!parentState) {
        const found = dfs(parentId);
        if (found) return found;
      }
    }
    stack.pop();
    state.set(nodeId, "visited");
    return null;
  };

  for (const item of contents) {
    if (!state.has(item.id)) {
      const found = dfs(item.id);
      if (found) return found;
    }
  }
  return null;
}

export function validateTrendObject(
  raw: unknown,
  config: AppConfig,
  fileName?: string
): ValidateTrendResult {
  const issues: ValidationIssue[] = [];
  const push = (code: string, path: string, message: string) => {
    issues.push({ code, path, message, ...(fileName ? { file: fileName } : {}) });
  };

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    push("V01", "", "Trend file must be a YAML mapping object");
    return { valid: false, trend: null, issues };
  }

  const parsed = TrendSchema.safeParse(raw);
  if (!parsed.success) {
    const rawObj = raw as Record<string, unknown>;
    const defaultLocale = config.default_locale;
    const names = rawObj.names as Record<string, unknown> | undefined;
    if (names && typeof names === "object" && !String(names[defaultLocale] ?? "").trim()) {
      push("V03", `names.${defaultLocale}`, `Missing required default locale "${defaultLocale}" in names`);
    }
    const summary = rawObj.summary as Record<string, unknown> | undefined;
    if (summary && typeof summary === "object" && !String(summary[defaultLocale] ?? "").trim()) {
      push("V03", `summary.${defaultLocale}`, `Missing required default locale "${defaultLocale}" in summary`);
    }
    if (Array.isArray(rawObj.contents)) {
      rawObj.contents.forEach((c, idx) => {
        const title = (c as Record<string, unknown> | null)?.title as Record<string, unknown> | undefined;
        if (title && typeof title === "object" && !String(title[defaultLocale] ?? "").trim()) {
          push("V03", `contents[${idx}].title.${defaultLocale}`, `Missing required default locale "${defaultLocale}" in content title`);
        }
      });
    }
    for (const err of parsed.error.issues) {
      const code = mapZodPathToCode(err.path);
      push(code, err.path.map(String).join("."), err.message);
    }
    return { valid: false, trend: null, issues };
  }

  const trend = parsed.data;
  const defaultLocale = config.default_locale;

  const allowedKinds = new Set(config.taxonomy.kinds.map((k) => k.id));
  const allowedPlatforms = new Set(config.platforms.map((p) => p.id));
  const allowedCertainty = new Set(config.taxonomy.certainty_levels.map((c) => c.id));
  const allowedPrecision = new Set(config.taxonomy.date_precision.map((d) => d.id));
  const allowedDeriveTypes = new Set(config.taxonomy.derive_types.map((d) => d.id));
  const allowedCountryMeaning = new Set(config.taxonomy.country_meaning.map((m) => m.id));
  const allowedAvailability = new Set(config.taxonomy.availability_statuses.map((a) => a.id));
  const allowedSourceKinds = new Set(config.taxonomy.source_kinds.map((s) => s.id));

  // V02: kind must exist in config
  if (!allowedKinds.has(trend.kind)) {
    push("V02", "kind", `Unknown kind "${trend.kind}". Allowed: ${[...allowedKinds].join(", ")}`);
  }

  // V03: default_locale text required in names and summary
  if (!trend.names[defaultLocale]?.trim()) {
    push("V03", `names.${defaultLocale}`, `Missing required default locale "${defaultLocale}" in names`);
  }
  if (!trend.summary[defaultLocale]?.trim()) {
    push("V03", `summary.${defaultLocale}`, `Missing required default locale "${defaultLocale}" in summary`);
  }

  // V04: unique ids in creators, contents, claims
  const creatorIds = new Set<string>();
  const creatorMap = new Map<string, (typeof trend.creators)[number]>();
  trend.creators.forEach((creator, idx) => {
    if (creatorIds.has(creator.id)) {
      push("V04", `creators[${idx}].id`, `Duplicate creator id "${creator.id}"`);
    }
    creatorIds.add(creator.id);
    creatorMap.set(creator.id, creator);
  });

  const contentIds = new Set<string>();
  const contentMap = new Map<string, (typeof trend.contents)[number]>();
  trend.contents.forEach((content, idx) => {
    if (contentIds.has(content.id)) {
      push("V04", `contents[${idx}].id`, `Duplicate content id "${content.id}"`);
    }
    contentIds.add(content.id);
    contentMap.set(content.id, content);
  });

  const claimIds = new Set<string>();
  trend.claims.forEach((claim, idx) => {
    if (claimIds.has(claim.id)) {
      push("V04", `claims[${idx}].id`, `Duplicate claim id "${claim.id}"`);
    }
    claimIds.add(claim.id);
  });

  // Track distinct accounts per creator for V16
  const accountsByCreator = new Map<string, Set<string>>();

  trend.contents.forEach((content, idx) => {
    const base = `contents[${idx}]`;

    // V03: title default locale
    if (!content.title[defaultLocale]?.trim()) {
      push("V03", `${base}.title.${defaultLocale}`, `Missing required default locale "${defaultLocale}" in content title`);
    }

    // V05: platform
    if (!allowedPlatforms.has(content.platform)) {
      push("V05", `${base}.platform`, `Unknown platform "${content.platform}"`);
    }

    // V06: creator ref
    if (!creatorIds.has(content.creator)) {
      push("V06", `${base}.creator`, `Unknown creator "${content.creator}"`);
    } else {
      const accountKey = `${content.platform}:${content.account.trim().toLowerCase()}`;
      if (!accountsByCreator.has(content.creator)) {
        accountsByCreator.set(content.creator, new Set());
      }
      accountsByCreator.get(content.creator)!.add(accountKey);
    }

    // V07: date precision
    if (!allowedPrecision.has(content.date_precision)) {
      push("V07", `${base}.date_precision`, `Unknown date_precision "${content.date_precision}"`);
    }

    // V08: ISO 3166-1 country & country_meaning
    if (content.country !== null && content.country !== undefined) {
      if (!isValidIsoCountry(content.country)) {
        push("V08", `${base}.country`, `Invalid ISO 3166-1 alpha-2 country code "${content.country}"`);
      }
      if (!content.country_meaning || !allowedCountryMeaning.has(content.country_meaning)) {
        push(
          "V08",
          `${base}.country_meaning`,
          `country_meaning must be one of [${[...allowedCountryMeaning].join(", ")}] when country is set`
        );
      }
    }

    // V09: canonical URL sanity check
    if (!normalizeUrl(content.url, config.platforms)) {
      push("V09", `${base}.url`, `Content URL "${content.url}" is not a valid canonicalizable URL`);
    }

    // V10: certainty
    if (!allowedCertainty.has(content.certainty)) {
      push("V10", `${base}.certainty`, `Unknown certainty "${content.certainty}"`);
    }

    // V17: availability & source kinds
    if (!allowedAvailability.has(content.availability)) {
      push("V17", `${base}.availability`, `Unknown availability status "${content.availability}"`);
    }
    content.sources.forEach((source, sIdx) => {
      if (source.kind && !allowedSourceKinds.has(source.kind)) {
        push("V17", `${base}.sources[${sIdx}].kind`, `Unknown source kind "${source.kind}"`);
      }
    });

    // V11 & V12: derives_from edges
    content.derives_from.forEach((edge, eIdx) => {
      if (edge.id === content.id) {
        push("V11", `${base}.derives_from[${eIdx}].id`, `Content "${content.id}" cannot derive from itself`);
        return;
      }
      const parent = contentMap.get(edge.id);
      if (!parent) {
        push("V11", `${base}.derives_from[${eIdx}].id`, `Unknown parent content "${edge.id}"`);
      } else if (content.published < parent.published) {
        push(
          "V12",
          `${base}.published`,
          `Derived content "${content.id}" (${content.published}) cannot precede parent "${parent.id}" (${parent.published})`
        );
      }
      if (!allowedDeriveTypes.has(edge.type)) {
        push("V11", `${base}.derives_from[${eIdx}].type`, `Unknown derive_type "${edge.type}"`);
      }
    });
  });

  // V13: DAG cycle detection
  const cycle = detectDerivationCycle(trend.contents);
  if (cycle) {
    push("V13", "contents", `Cycle detected in derives_from graph: ${cycle.join(" -> ")}`);
  }

  // V16: Multi-account creator requires identity_source
  for (const [creatorId, accounts] of accountsByCreator.entries()) {
    if (accounts.size > 1) {
      const creator = creatorMap.get(creatorId);
      if (!creator?.identity_source) {
        push(
          "V16",
          "creators",
          `Creator "${creatorId}" links ${accounts.size} distinct accounts (${[...accounts].join(", ")}) and must provide a public identity_source HTTPS URL`
        );
      }
    }
  }

  // V14: Claims validation
  trend.claims.forEach((claim, idx) => {
    const base = `claims[${idx}]`;
    if (!creatorIds.has(claim.by)) {
      push("V06", `${base}.by`, `Claim references unknown creator "${claim.by}"`);
    }
    if (!claim.text[defaultLocale]?.trim()) {
      push("V03", `${base}.text.${defaultLocale}`, `Missing required default locale "${defaultLocale}" in claim text`);
    }
    if (!allowedCertainty.has(claim.certainty)) {
      push("V10", `${base}.certainty`, `Unknown certainty "${claim.certainty}" in claim`);
    }
    claim.sources.forEach((source, sIdx) => {
      if (source.kind && !allowedSourceKinds.has(source.kind)) {
        push("V17", `${base}.sources[${sIdx}].kind`, `Unknown source kind "${source.kind}"`);
      }
    });
    claim.contradicted_by.forEach((targetId, tIdx) => {
      if (!contentIds.has(targetId)) {
        push(
          "V14",
          `${base}.contradicted_by[${tIdx}]`,
          `Claim references unknown contradicting content "${targetId}"`
        );
      }
    });
  });

  return {
    valid: issues.length === 0,
    trend: issues.length === 0 ? trend : null,
    issues,
  };
}

export interface ValidateArchiveResult {
  valid: boolean;
  trends: Trend[];
  issues: ValidationIssue[];
}

export function validateTrendsCollection(
  rawFiles: Array<{ fileName: string; data: unknown }>,
  config: AppConfig
): ValidateArchiveResult {
  const issues: ValidationIssue[] = [];
  const trends: Trend[] = [];
  const seenTrendIds = new Map<string, string>();
  const seenUrls = new Map<string, { trendId: string; fileName: string; contentId: string }>();

  for (const item of rawFiles) {
    const res = validateTrendObject(item.data, config, item.fileName);
    issues.push(...res.issues);
    if (!res.trend) continue;

    if (seenTrendIds.has(res.trend.id)) {
      issues.push({
        code: "V04",
        path: "id",
        file: item.fileName,
        message: `Duplicate trend id "${res.trend.id}" (already defined in ${seenTrendIds.get(res.trend.id)})`,
      });
      continue;
    }
    seenTrendIds.set(res.trend.id, item.fileName);

    // V18: Duplicate canonical content URL across different trends
    for (const content of res.trend.contents) {
      const canonical = normalizeUrl(content.url, config.platforms);
      if (!canonical) continue;
      const existing = seenUrls.get(canonical);
      if (existing && existing.trendId !== res.trend.id) {
        issues.push({
          code: "V18",
          path: `contents.${content.id}.url`,
          file: item.fileName,
          message: `Canonical URL "${canonical}" already belongs to trend "${existing.trendId}" (${existing.fileName})`,
        });
      } else if (!existing) {
        seenUrls.set(canonical, {
          trendId: res.trend.id,
          fileName: item.fileName,
          contentId: content.id,
        });
      }
    }

    trends.push(res.trend);
  }

  return {
    valid: issues.length === 0,
    trends,
    issues,
  };
}
