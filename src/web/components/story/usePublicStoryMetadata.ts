import { useEffect } from "react";
import { pickOriginalText } from "../../../core/iso";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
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
    const appName = t(strings, "app.name");
    const interpretation = t(
      strings,
      "policy.interpretation",
      trend.meta.interpretation
    );
    document.title = `${title} — ${appName}`;
    const pageUrl = `${window.location.origin}/${lang}/trend/${trend.id}/`;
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
