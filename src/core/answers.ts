import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { pickLocalizedText, pickOriginalText } from "./iso";
import { normalizeUrl } from "./normalize";
import { computeLastVerified } from "./export";
import type {
  ConflictingClaimResult,
  GraphBackend,
  LineageConfidenceResult,
  RelatedTrendResult,
} from "./reference";

export type AnswerStatus =
  | "documented"
  | "not_documented"
  | "not_documented_in_country";

export interface FindOriginAnswer {
  status: "documented" | "not_documented";
  query: string;
  trend: {
    id: string;
    kind: string;
    name: string;
  } | null;
  first_seen: {
    id: string;
    title: string;
    published: string;
    date_precision: string;
    country: string | null;
    platform: string;
    account: string;
    creator: string;
    url: string;
    availability: string;
    archive_url?: string;
  } | null;
  certainty: string | null;
  sources: Array<{ url: string; title?: string; publisher?: string; kind?: string; retrieved: string }>;
  conflicting_claims: ConflictingClaimResult[];
  last_verified: string | null;
  license: string;
  permalink: string | null;
  interpretation: string;
}

export interface PathBetweenAnswer {
  status: AnswerStatus;
  query: string;
  country: string;
  trend: {
    id: string;
    kind: string;
    name: string;
  } | null;
  chain: Array<{
    id: string;
    title: string;
    published: string;
    country: string | null;
    platform: string;
    account: string;
    url: string;
    availability: string;
    archive_url?: string;
    certainty: string;
  }>;
  lineage_confidence: LineageConfidenceResult | null;
  certainty: string | null;
  sources: Array<{ url: string; title?: string; publisher?: string; kind?: string; retrieved: string }>;
  last_verified: string | null;
  license: string;
  permalink: string | null;
  interpretation: string;
}

export interface RelatedTrendsAnswer {
  status: "documented" | "not_documented";
  trend_id: string;
  related: RelatedTrendResult[];
  license: string;
  interpretation: string;
}

function buildPermalink(
  siteUrl: string | undefined,
  lang: string,
  trendId: string
): string {
  const base = (siteUrl ?? "").replace(/\/+$/, "");
  return `${base}/${lang}/trend/${trendId}/`;
}

export function findTrend(
  query: string,
  trends: Trend[],
  config: AppConfig
): Trend | null {
  const raw = query.trim();
  if (!raw) return null;

  // 1. Canonical URL lookup
  const canonicalInput = normalizeUrl(raw, config.platforms);
  if (canonicalInput) {
    for (const trend of trends) {
      for (const content of trend.contents) {
        const canonicalContent = normalizeUrl(content.url, config.platforms);
        if (canonicalContent && canonicalContent === canonicalInput) {
          return trend;
        }
      }
    }
  }

  const lower = raw.toLowerCase();

  // 2. Exact match on id, localized names, or aliases
  for (const trend of trends) {
    if (trend.id.toLowerCase() === lower) return trend;
    for (const name of Object.values(trend.names)) {
      if (name.trim().toLowerCase() === lower) return trend;
    }
    for (const alias of trend.aliases) {
      if (alias.trim().toLowerCase() === lower) return trend;
    }
  }

  // 3. Substring match on id, names, aliases, or creator displays
  for (const trend of trends) {
    if (trend.id.toLowerCase().includes(lower)) return trend;
    if (Object.values(trend.names).some((n) => n.toLowerCase().includes(lower))) {
      return trend;
    }
    if (trend.aliases.some((a) => a.toLowerCase().includes(lower))) {
      return trend;
    }
    if (trend.creators.some((c) => c.display.toLowerCase().includes(lower))) {
      return trend;
    }
  }

  return null;
}

export function findOrigin(
  query: string,
  trends: Trend[],
  backend: GraphBackend,
  config: AppConfig,
  options?: { lang?: string; siteUrl?: string; interpretation?: string }
): FindOriginAnswer {
  const lang = options?.lang ?? config.default_locale;
  const interpretation = options?.interpretation ?? config.interpretation;
  const trend = findTrend(query, trends, config);

  if (!trend) {
    return {
      status: "not_documented",
      query,
      trend: null,
      first_seen: null,
      certainty: null,
      sources: [],
      conflicting_claims: [],
      last_verified: null,
      license: config.license,
      permalink: null,
      interpretation,
    };
  }

  const earliest = backend.firstSeen(trend.id);
  const firstContent = earliest
    ? trend.contents.find((c) => c.id === earliest.id)
    : undefined;

  if (!firstContent) {
    return {
      status: "not_documented",
      query,
      trend: {
        id: trend.id,
        kind: trend.kind,
        name: pickOriginalText(trend.names, trend.name_origin_locale),
      },
      first_seen: null,
      certainty: null,
      sources: [],
      conflicting_claims: [],
      last_verified: computeLastVerified(trend),
      license: config.license,
      permalink: buildPermalink(options?.siteUrl, lang, trend.id),
      interpretation,
    };
  }

  const creator =
    trend.creators.find((c) => c.id === firstContent.creator)?.display ??
    firstContent.creator;

  return {
    status: "documented",
    query,
    trend: {
      id: trend.id,
      kind: trend.kind,
      name: pickOriginalText(trend.names, trend.name_origin_locale),
    },
    first_seen: {
      id: firstContent.id,
      title: pickLocalizedText(firstContent.title, lang, config.default_locale),
      published: firstContent.published,
      date_precision: firstContent.date_precision,
      country: firstContent.country ?? null,
      platform: firstContent.platform,
      account: firstContent.account,
      creator,
      url: firstContent.url,
      availability: firstContent.availability,
      ...(firstContent.archive_url ? { archive_url: firstContent.archive_url } : {}),
    },
    certainty: firstContent.certainty,
    sources: firstContent.sources,
    conflicting_claims: backend.conflictingClaims(trend.id),
    last_verified: computeLastVerified(trend),
    license: config.license,
    permalink: buildPermalink(options?.siteUrl, lang, trend.id),
    interpretation,
  };
}

export function pathBetween(
  query: string,
  country: string,
  trends: Trend[],
  backend: GraphBackend,
  config: AppConfig,
  options?: { lang?: string; siteUrl?: string; interpretation?: string }
): PathBetweenAnswer {
  const lang = options?.lang ?? config.default_locale;
  const interpretation = options?.interpretation ?? config.interpretation;
  const normalizedCountry = country.trim().toUpperCase();
  const trend = findTrend(query, trends, config);

  if (!trend) {
    return {
      status: "not_documented",
      query,
      country: normalizedCountry,
      trend: null,
      chain: [],
      lineage_confidence: null,
      certainty: null,
      sources: [],
      last_verified: null,
      license: config.license,
      permalink: null,
      interpretation,
    };
  }

  const permalink = buildPermalink(options?.siteUrl, lang, trend.id);
  const trendInfo = {
    id: trend.id,
    kind: trend.kind,
    name: pickOriginalText(trend.names, trend.name_origin_locale),
  };

  const path = backend.pathToCountry(trend.id, normalizedCountry);
  if (!path || path.chain.length === 0) {
    return {
      status: "not_documented_in_country",
      query,
      country: normalizedCountry,
      trend: trendInfo,
      chain: [],
      lineage_confidence: null,
      certainty: null,
      sources: [],
      last_verified: computeLastVerified(trend),
      license: config.license,
      permalink,
      interpretation,
    };
  }

  const byId = new Map(trend.contents.map((c) => [c.id, c]));
  const chainItems = path.chain
    .slice()
    .reverse()
    .map((id) => byId.get(id))
    .filter((c): c is Trend["contents"][number] => Boolean(c));

  const lineageConfidence = backend.lineageConfidence(trend.id, normalizedCountry);
  const seenSources = new Map<string, Trend["contents"][number]["sources"][number]>();
  for (const item of chainItems) {
    for (const src of item.sources) {
      if (!seenSources.has(src.url)) {
        seenSources.set(src.url, src);
      }
    }
  }

  return {
    status: "documented",
    query,
    country: normalizedCountry,
    trend: trendInfo,
    chain: chainItems.map((item) => ({
      id: item.id,
      title: pickLocalizedText(item.title, lang, config.default_locale),
      published: item.published,
      country: item.country ?? null,
      platform: item.platform,
      account: item.account,
      url: item.url,
      availability: item.availability,
      ...(item.archive_url ? { archive_url: item.archive_url } : {}),
      certainty: item.certainty,
    })),
    lineage_confidence: lineageConfidence,
    certainty: lineageConfidence?.weakest_certainty ?? chainItems[0]?.certainty ?? null,
    sources: Array.from(seenSources.values()),
    last_verified: computeLastVerified(trend),
    license: config.license,
    permalink,
    interpretation,
  };
}

export function relatedTrendsAnswer(
  trendId: string,
  trends: Trend[],
  backend: GraphBackend,
  config: AppConfig,
  options?: { interpretation?: string }
): RelatedTrendsAnswer {
  const interpretation = options?.interpretation ?? config.interpretation;
  const trend = findTrend(trendId, trends, config);
  if (!trend) {
    return {
      status: "not_documented",
      trend_id: trendId,
      related: [],
      license: config.license,
      interpretation,
    };
  }

  return {
    status: "documented",
    trend_id: trend.id,
    related: backend.relatedTrends(trend.id),
    license: config.license,
    interpretation,
  };
}
