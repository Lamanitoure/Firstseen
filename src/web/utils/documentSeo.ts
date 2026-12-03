function upsertMetaByName(name: string, content: string | null): void {
  if (typeof document === "undefined") return;
  const selector = `meta[name="${name}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.content = content;
    return;
  }
  const meta = document.createElement("meta");
  meta.name = name;
  meta.content = content;
  document.head.appendChild(meta);
}

function upsertMetaByProperty(property: string, content: string | null): void {
  if (typeof document === "undefined") return;
  const selector = `meta[property="${property}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.setAttribute("property", property);
    existing.content = content;
    return;
  }
  const meta = document.createElement("meta");
  meta.setAttribute("property", property);
  meta.content = content;
  document.head.appendChild(meta);
}

function upsertCanonical(url: string): void {
  if (typeof document === "undefined") return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = url;
}

export function applyDocumentSeo(options: {
  title: string;
  description: string;
  canonicalUrl: string;
  lang: string;
  siteName: string;
  ogType?: "website" | "article";
  imageUrl?: string | null;
  robots?: string | null;
}): void {
  if (typeof document === "undefined") return;
  document.title = options.title;
  upsertCanonical(options.canonicalUrl);
  upsertMetaByName("description", options.description);
  upsertMetaByName("robots", options.robots ?? null);
  upsertMetaByProperty("og:type", options.ogType ?? "website");
  upsertMetaByProperty("og:site_name", options.siteName);
  upsertMetaByProperty("og:locale", options.lang);
  upsertMetaByProperty("og:url", options.canonicalUrl);
  upsertMetaByProperty("og:title", options.title);
  upsertMetaByProperty("og:description", options.description);
  upsertMetaByProperty("og:image", options.imageUrl ?? null);
  upsertMetaByName(
    "twitter:card",
    options.imageUrl ? "summary_large_image" : "summary"
  );
  upsertMetaByName("twitter:title", options.title);
  upsertMetaByName("twitter:description", options.description);
  upsertMetaByName("twitter:image", options.imageUrl ?? null);
}
