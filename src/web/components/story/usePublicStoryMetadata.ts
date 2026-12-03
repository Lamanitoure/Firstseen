import { useEffect } from "react";
import { pickLocalizedText, pickOriginalText } from "../../../core/iso";
import { resolveMediaVisualUrl } from "../../../core/mediaVisual";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import { applyDocumentSeo } from "../../utils/documentSeo";
import { buildStoryJsonLd } from "./storyUtils";

/** Public pages own their discoverability metadata; analysis pages intentionally do not. */
export function usePublicStoryMetadata(
  trend: ExportedTrendPayload | null,
  lang: string,
  config: AppConfig,
  strings: Record<string, string>
) {
  useEffect(() => {
    if (!trend) return;

    const title = pickOriginalText(trend.names, trend.name_origin_locale);
    const summary = pickLocalizedText(
      trend.summary,
      lang,
      config.default_locale
    );
    const appName = t(strings, "app.name");
    const interpretation = t(
      strings,
      "policy.interpretation",
      trend.meta.interpretation
    );
    const pageUrl = `${window.location.origin}/${lang}/trend/${trend.id}/`;
    const imageUrl =
      trend.journey
        .map((step) =>
          resolveMediaVisualUrl(
            step.media,
            step.url,
            step.platform,
            config.platforms
          )
        )
        .find(Boolean) ?? null;

    applyDocumentSeo({
      title: `${title} — ${appName}`,
      description: summary || interpretation,
      canonicalUrl: pageUrl,
      lang,
      siteName: appName,
      ogType: "article",
      imageUrl,
      robots: null,
    });

    const jsonLd = buildStoryJsonLd(
      trend,
      lang,
      config,
      appName,
      interpretation,
      pageUrl
    );

    let script = document.getElementById(
      "fs-dynamic-jsonld"
    ) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = "fs-dynamic-jsonld";
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(jsonLd);

    return () => {
      script?.remove();
    };
  }, [trend, lang, config, strings]);
}
