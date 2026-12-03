import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { pickLocalizedText, pickOriginalText } from "./iso";
import { resolveMediaVisualUrl } from "./mediaVisual";
import { normalizeUrl } from "./normalize";
import type {
  ConflictingClaimResult,
  GraphBackend,
  LineageConfidenceResult,
  PlatformBridgeResult,
  RecurringCreatorResult,
  RelatedTrendResult,
} from "./reference";

export interface ExportedTrendPayload {
  id: string;
  fixture?: boolean;
  kind: string;
  names: Record<string, string>;
  name_origin_locale: string;
  aliases: string[];
  motifs: string[];
  summary: Record<string, string>;
  creators: Trend["creators"];
  contents: Trend["contents"];
  claims: Trend["claims"];
  first_seen: {
    id: string;
    published: string;
    country: string | null;
    platform: string;
    account: string;
    creator: string;
    certainty: string;
    url: string;
  } | null;
  journey: Array<{
    id: string;
    title: Record<string, string>;
    description?: Record<string, string>;
    published: string;
    date_precision: string;
    country: string | null;
    country_meaning: string | null;
    platform: string;
    account: string;
    creator: string;
    creator_display: string;
    url: string;
    availability: string;
    archive_url?: string;
    media?: Trend["contents"][number]["media"];
    derives_from: Trend["contents"][number]["derives_from"];
    certainty: string;
    sources: Trend["contents"][number]["sources"];
  }>;
  conflicts: ConflictingClaimResult[];
  bridges: PlatformBridgeResult[];
  confidence_by_country: Record<string, LineageConfidenceResult>;
  related: RelatedTrendResult[];
  recurring_creators?: RecurringCreatorResult[];
  meta: {
    schema_version: string;
    license: string;
    interpretation: string;
    last_verified: string;
  };
}

export interface IndexPreviewSlide {
  step_id: string;
  published: string;
  country: string | null;
  platform: string;
  title: Record<string, string>;
  thumbnail_url: string | null;
}

export interface IndexEntry {
  id: string;
  fixture?: boolean;
  kind: string;
  names: Record<string, string>;
  name_origin_locale: string;
  aliases: string[];
  motifs: string[];
  summary: Record<string, string>;
  creators: Array<{ id: string; display: string; ref?: string }>;
  platforms: string[];
  countries: string[];
  certainties: string[];
  first_country: string | null;
  first_date: string | null;
  countries_count: number;
  steps_count: number;
  has_conflict: boolean;
  thumbnail_url: string | null;
  country_path: string[];
  preview_slides?: IndexPreviewSlide[];
}

export interface ArchiveIndexPayload {
  schema_version: string;
  default_locale: string;
  locales: string[];
  interpretation: string;
  license: string;
  trends: IndexEntry[];
  urls: Record<string, string>;
}

export function computeLastVerified(trend: Trend): string {
  const dates: string[] = [];
  for (const content of trend.contents) {
    for (const source of content.sources) {
      dates.push(source.retrieved);
    }
  }
  for (const claim of trend.claims) {
    for (const source of claim.sources) {
      dates.push(source.retrieved);
    }
  }
  dates.sort();
  return dates[dates.length - 1] ?? new Date().toISOString().slice(0, 10);
}

export function buildTrendJson(
  trend: Trend,
  config: AppConfig,
  backend: GraphBackend
): ExportedTrendPayload {
  const creatorDisplayMap = new Map(trend.creators.map((c) => [c.id, c.display]));
  const sortedContents = [...trend.contents].sort((a, b) =>
    a.published !== b.published
      ? a.published < b.published
        ? -1
        : 1
      : a.id.localeCompare(b.id)
  );

  const first = backend.firstSeen(trend.id);
  const firstContent = first
    ? sortedContents.find((c) => c.id === first.id) ?? null
    : null;

  const countries = Array.from(
    new Set(
      sortedContents
        .map((c) => c.country)
        .filter((c): c is string => Boolean(c))
    )
  ).sort();

  const confidenceByCountry: Record<string, LineageConfidenceResult> = {};
  for (const country of countries) {
    const conf = backend.lineageConfidence(trend.id, country);
    if (conf) {
      confidenceByCountry[country] = conf;
    }
  }

  return {
    ...(trend.fixture ? { fixture: true } : {}),
    id: trend.id,
    kind: trend.kind,
    names: trend.names,
    name_origin_locale: trend.name_origin_locale,
    aliases: trend.aliases,
    motifs: trend.motifs,
    summary: trend.summary,
    creators: trend.creators,
    contents: sortedContents,
    claims: trend.claims,
    first_seen: firstContent
      ? {
          id: firstContent.id,
          published: firstContent.published,
          country: firstContent.country ?? null,
          platform: firstContent.platform,
          account: firstContent.account,
          creator: firstContent.creator,
          certainty: firstContent.certainty,
          url: firstContent.url,
        }
      : null,
    journey: sortedContents.map((content) => ({
      id: content.id,
      title: content.title,
      ...(content.description ? { description: content.description } : {}),
      published: content.published,
      date_precision: content.date_precision,
      country: content.country ?? null,
      country_meaning: content.country_meaning ?? null,
      platform: content.platform,
      account: content.account,
      creator: content.creator,
      creator_display: creatorDisplayMap.get(content.creator) ?? content.creator,
      url: content.url,
      availability: content.availability,
      ...(content.archive_url ? { archive_url: content.archive_url } : {}),
      ...(content.media ? { media: content.media } : {}),
      derives_from: content.derives_from,
      certainty: content.certainty,
      sources: content.sources,
    })),
    conflicts: backend.conflictingClaims(trend.id),
    bridges: backend.platformBridges(trend.id),
    confidence_by_country: confidenceByCountry,
    related: backend.relatedTrends(trend.id),
    recurring_creators: backend.recurringCreators
      ? backend.recurringCreators(trend.id)
      : [],
    meta: {
      schema_version: config.schema_version,
      license: config.license,
      interpretation: config.interpretation,
      last_verified: computeLastVerified(trend),
    },
  };
}

export function buildIndex(
  trends: Trend[],
  locales: string[],
  config: AppConfig,
  backend: GraphBackend
): ArchiveIndexPayload {
  const urls: Record<string, string> = {};
  const entries: IndexEntry[] = [];

  const sortedTrends = [...trends].sort((a, b) => a.id.localeCompare(b.id));

  for (const trend of sortedTrends) {
    const first = backend.firstSeen(trend.id);
    const firstContent = first
      ? trend.contents.find((c) => c.id === first.id)
      : undefined;

    const sortedContents = [...trend.contents].sort((a, b) =>
      a.published !== b.published
        ? a.published < b.published
          ? -1
          : 1
        : a.id.localeCompare(b.id)
    );
    const countryPath: string[] = [];
    for (const content of sortedContents) {
      if (content.country && !countryPath.includes(content.country)) {
        countryPath.push(content.country);
      }
    }

    const countries = [...countryPath].sort();

    const platforms = Array.from(
      new Set(trend.contents.map((c) => c.platform))
    ).sort();

    const certainties = Array.from(
      new Set(trend.contents.map((c) => c.certainty))
    ).sort();

    const thumbnailUrl =
      trend.contents
        .map((content) =>
          resolveMediaVisualUrl(
            content.media,
            content.url,
            content.platform,
            config.platforms
          )
        )
        .find(Boolean) ?? null;

    for (const content of trend.contents) {
      const canonical = normalizeUrl(content.url, config.platforms);
      if (canonical && !urls[canonical]) {
        urls[canonical] = trend.id;
      }
    }

    entries.push({
      ...(trend.fixture ? { fixture: true } : {}),
      id: trend.id,
      kind: trend.kind,
      names: trend.names,
      name_origin_locale: trend.name_origin_locale,
      aliases: trend.aliases,
      motifs: trend.motifs,
      summary: trend.summary,
      creators: trend.creators.map((c) => ({
        id: c.id,
        display: c.display,
        ...(c.ref ? { ref: c.ref } : {}),
      })),
      platforms,
      countries,
      certainties,
      first_country: firstContent?.country ?? null,
      first_date: firstContent?.published ?? null,
      countries_count: countries.length,
      steps_count: trend.contents.length,
      has_conflict: backend.conflictingClaims(trend.id).length > 0 || trend.claims.length > 0,
      thumbnail_url: thumbnailUrl,
      country_path: countryPath,
      preview_slides: sortedContents.map((content) => ({
        step_id: content.id,
        published: content.published,
        country: content.country ?? null,
        platform: content.platform,
        title: content.title,
        thumbnail_url: resolveMediaVisualUrl(
          content.media,
          content.url,
          content.platform,
          config.platforms
        ),
      })),
    });
  }

  return {
    schema_version: config.schema_version,
    default_locale: config.default_locale,
    locales: [...locales].sort(),
    interpretation: config.interpretation,
    license: config.license,
    trends: entries,
    urls,
  };
}

export function buildClaimReviewJsonLd(
  trend: Trend,
  lang: string,
  config: AppConfig,
  siteUrl: string,
  options?: {
    appName?: string;
    interpretation?: string;
    firstSeenId?: string | null;
    imageUrl?: string | null;
  }
): Record<string, unknown> {
  const base = siteUrl.replace(/\/+$/, "");
  const pageUrl = `${base}/${lang}/trend/${trend.id}/`;
  const name = pickOriginalText(trend.names, trend.name_origin_locale);
  const description = pickLocalizedText(trend.summary, lang, config.default_locale);
  const appName = options?.appName ?? "First Seen";
  const interpretation = options?.interpretation ?? config.interpretation;
  const safeImage =
    options?.imageUrl && options.imageUrl.startsWith("https://")
      ? options.imageUrl
      : undefined;
  const firstContent = options?.firstSeenId
    ? trend.contents.find((c) => c.id === options.firstSeenId)
    : [...trend.contents].sort((a, b) =>
        a.published !== b.published
          ? a.published < b.published
            ? -1
            : 1
          : a.id.localeCompare(b.id)
      )[0];

  const claimReviews = trend.claims.map((claim) => {
    const claimAuthor =
      trend.creators.find((c) => c.id === claim.by)?.display ?? claim.by;
    return {
      "@type": "ClaimReview",
      url: `${pageUrl}#claim-${claim.id}`,
      claimReviewed: pickLocalizedText(claim.text, lang, config.default_locale),
      author: {
        "@type": "Organization",
        name: appName,
      },
      itemReviewed: {
        "@type": "Claim",
        author: {
          "@type": "Person",
          name: claimAuthor,
        },
        datePublished: firstContent?.published ?? undefined,
      },
      reviewRating: {
        "@type": "Rating",
        alternateName: `${claim.certainty} (${interpretation})`,
      },
    };
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": pageUrl,
        url: pageUrl,
        name,
        description,
        inLanguage: lang,
        license: config.license,
        dateModified: computeLastVerified(trend),
        ...(safeImage ? { primaryImageOfPage: safeImage } : {}),
        mainEntity: firstContent
          ? {
              "@type": "CreativeWork",
              name,
              datePublished: firstContent.published,
              url: firstContent.url,
              ...(safeImage ? { image: safeImage } : {}),
            }
          : undefined,
      },
      ...claimReviews,
    ],
  };
}

export function buildLlmsTxt(
  trends: Trend[],
  config: AppConfig,
  siteUrl: string
): string {
  const base = siteUrl.replace(/\/+$/, "");
  const lines: string[] = [
    "# First Seen",
    "",
    `> Open archive tracing the first documented appearance and geographic/platform propagation of cultural trends. Policy: ${config.interpretation}. License: ${config.license}.`,
    "",
    "## Machine-Readable & Agent Endpoints",
    `- Streamable HTTP MCP server: ${base}/mcp`,
    `- Archive index JSON: ${base}/data/index.json`,
    `- Canonical JSON Schema: ${base}/data/schema.json`,
    `- Relate Cypher seed statements: ${base}/data/cypher-seed.json`,
    `- Canonical Cypher rules manifest: ${base}/data/rules.json`,
    `- Express Signal intake (moderated queue): ${base}/api/signals`,
    `- Relate draft cross-check endpoint: ${base}/api/cross-check`,
    `- Canonical URL lookup map is included in index.json under \`urls\`.`,
    "",
    "## Documented Trends",
  ];

  for (const trend of [...trends].sort((a, b) => a.id.localeCompare(b.id))) {
    const title = pickOriginalText(trend.names, trend.name_origin_locale);
    const summary = pickLocalizedText(trend.summary, config.default_locale, config.default_locale);
    lines.push(`- [${title}](${base}/data/${trend.id}.json): ${summary}`);
  }

  return `${lines.join("\n")}\n`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderSitemapUrlEntry(
  loc: string,
  alternates?: Array<{ hreflang: string; href: string }>
): string {
  if (!alternates || alternates.length === 0) {
    return `  <url><loc>${escapeXml(loc)}</loc></url>`;
  }
  const links = alternates
    .map(
      (alt) =>
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`
    )
    .join("\n");
  return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n${links}\n  </url>`;
}

export function buildSitemapXml(
  trends: Trend[],
  locales: string[],
  siteUrl: string,
  defaultLocale = "en"
): string {
  const base = siteUrl.replace(/\/+$/, "");
  const orderedLocales = [...new Set(locales)].sort();
  const fallbackLang = orderedLocales.includes(defaultLocale)
    ? defaultLocale
    : (orderedLocales[0] ?? defaultLocale);
  const entries: string[] = [];

  const alternatesFor = (pathForLang: (lang: string) => string) => {
    const alts = orderedLocales.map((lang) => ({
      hreflang: lang,
      href: `${base}${pathForLang(lang)}`,
    }));
    if (fallbackLang) {
      alts.push({
        hreflang: "x-default",
        href: `${base}${pathForLang(fallbackLang)}`,
      });
    }
    return alts;
  };

  for (const lang of orderedLocales) {
    entries.push(
      renderSitemapUrlEntry(`${base}/${lang}/`, alternatesFor((l) => `/${l}/`))
    );
    entries.push(
      renderSitemapUrlEntry(
        `${base}/${lang}/graph/`,
        alternatesFor((l) => `/${l}/graph/`)
      )
    );
    entries.push(
      renderSitemapUrlEntry(
        `${base}/${lang}/contribute/`,
        alternatesFor((l) => `/${l}/contribute/`)
      )
    );
    for (const trend of trends) {
      entries.push(
        renderSitemapUrlEntry(
          `${base}/${lang}/trend/${trend.id}/`,
          alternatesFor((l) => `/${l}/trend/${trend.id}/`)
        )
      );
    }
  }
  for (const trend of trends) {
    entries.push(renderSitemapUrlEntry(`${base}/data/${trend.id}.json`));
  }
  entries.push(renderSitemapUrlEntry(`${base}/data/index.json`));
  entries.push(renderSitemapUrlEntry(`${base}/data/rules.json`));
  entries.push(renderSitemapUrlEntry(`${base}/llms.txt`));

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`;
}

export function buildRobotsTxt(siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /moderation/",
    "Disallow: /*/moderation/",
    "Disallow: /submission/",
    "Disallow: /*/submission/",
    "Disallow: /signal/",
    "Disallow: /*/signal/",
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");
}

