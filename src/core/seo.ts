import { getLocaleDirection } from "./iso";

export interface HreflangAlternate {
  hreflang: string;
  href: string;
}

export interface HeadMetadataOptions {
  lang: string;
  title: string;
  description: string;
  canonicalUrl: string;
  siteName?: string;
  ogType?: "website" | "article";
  imageUrl?: string | null;
  alternates?: HreflangAlternate[];
  jsonLd?: Record<string, unknown>;
  robots?: string;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function serializeJsonLd(jsonLd: Record<string, unknown>): string {
  return JSON.stringify(jsonLd).replace(/</g, "\\u003c");
}

function isSafeHttpsUrl(raw?: string | null): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function buildLocalizedAlternates(
  baseUrl: string,
  locales: readonly string[],
  defaultLocale: string,
  relativePathForLang: (lang: string) => string
): HreflangAlternate[] {
  const base = baseUrl.replace(/\/+$/, "");
  const ordered = [...new Set(locales)].sort();
  const alternates: HreflangAlternate[] = ordered.map((lang) => ({
    hreflang: lang,
    href: `${base}${relativePathForLang(lang)}`,
  }));
  const fallbackLang = ordered.includes(defaultLocale)
    ? defaultLocale
    : (ordered[0] ?? defaultLocale);
  if (fallbackLang) {
    alternates.push({
      hreflang: "x-default",
      href: `${base}${relativePathForLang(fallbackLang)}`,
    });
  }
  return alternates;
}

export function buildHomeJsonLd(options: {
  siteUrl: string;
  lang: string;
  appName: string;
  description: string;
  license: string;
}): Record<string, unknown> {
  const base = options.siteUrl.replace(/\/+$/, "");
  const pageUrl = `${base}/${options.lang}/`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        url: `${base}/`,
        name: options.appName,
        description: options.description,
        inLanguage: options.lang,
        license: options.license,
      },
      {
        "@type": "CollectionPage",
        "@id": pageUrl,
        url: pageUrl,
        name: options.appName,
        description: options.description,
        inLanguage: options.lang,
        isPartOf: { "@id": `${base}/#website` },
      },
    ],
  };
}

export function injectHeadMetadata(
  templateHtml: string,
  options: HeadMetadataOptions
): string {
  const dir = getLocaleDirection(options.lang);
  let html = templateHtml.replace(
    /<html[^>]*lang="[^"]*"[^>]*>/i,
    `<html lang="${escapeHtml(options.lang)}" dir="${dir}">`
  );
  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(options.title)}</title>`
  );

  // Strip template SEO/social tags so pre-rendered routes never emit duplicates
  html = html
    .replace(
      /\s*<meta\b[^>]*\bname=["'](?:description|robots|twitter:[^"']+)["'][^>]*\/?>/gi,
      ""
    )
    .replace(
      /\s*<meta\b[^>]*\bproperty=["']og:[^"']+["'][^>]*\/?>/gi,
      ""
    )
    .replace(
      /\s*<link\b[^>]*\brel=["'](?:canonical|alternate)["'][^>]*\/?>/gi,
      ""
    )
    .replace(
      /\s*<script\b[^>]*\bid=["']fs-static-jsonld["'][^>]*>[\s\S]*?<\/script>/gi,
      ""
    );

  const safeImage = isSafeHttpsUrl(options.imageUrl) ? options.imageUrl : null;
  const ogType = options.ogType ?? "website";
  const siteName = options.siteName ?? "First Seen";
  const headParts: string[] = [
    `<meta name="description" content="${escapeHtml(options.description)}" />`,
  ];

  if (options.robots) {
    headParts.push(`<meta name="robots" content="${escapeHtml(options.robots)}" />`);
  }

  headParts.push(
    `<link rel="canonical" href="${escapeHtml(options.canonicalUrl)}" />`
  );

  if (options.alternates && !options.robots?.toLowerCase().includes("noindex")) {
    for (const alt of options.alternates) {
      headParts.push(
        `<link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(alt.href)}" />`
      );
    }
  }

  headParts.push(
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:locale" content="${escapeHtml(options.lang)}" />`,
    `<meta property="og:url" content="${escapeHtml(options.canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(options.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(options.description)}" />`
  );

  if (safeImage) {
    headParts.push(
      `<meta property="og:image" content="${escapeHtml(safeImage)}" />`
    );
  }

  headParts.push(
    `<meta name="twitter:card" content="${safeImage ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${escapeHtml(options.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(options.description)}" />`
  );

  if (safeImage) {
    headParts.push(
      `<meta name="twitter:image" content="${escapeHtml(safeImage)}" />`
    );
  }

  if (options.jsonLd) {
    headParts.push(
      `<script id="fs-static-jsonld" type="application/ld+json">${serializeJsonLd(options.jsonLd)}</script>`
    );
  }

  return html.replace("</head>", `  ${headParts.join("\n    ")}\n  </head>`);
}

export function resolveRobotsHeaderForPath(pathname: string): string | null {
  if (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    /(?:^|\/)(?:moderation|submission|signal)(?:\/|$)/.test(pathname)
  ) {
    return "noindex, nofollow";
  }
  if (/\/trend\/[^/]+\/analysis(?:\/|$)/.test(pathname)) {
    return "noindex, follow";
  }
  return null;
}
