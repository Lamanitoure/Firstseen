import React from "react";
import { t } from "../i18n";
import type { RouteState } from "../types";
import { LanguageSelector } from "./LanguageSelector";

interface TopBarProps {
  lang: string;
  locales: string[];
  localePreference: string | null;
  deviceResolvedLocale: string;
  route: RouteState;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
  onChangeLocalePreference: (nextLocale: string | null) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  locales,
  localePreference,
  deviceResolvedLocale,
  route,
  strings,
  onNavigate,
  onChangeLocalePreference,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-8 sm:py-4">
        {/* Zone 1: Brand Wordmark */}
        <a
          href={`/${lang}/`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ view: "home", lang });
          }}
          className="shrink-0 whitespace-nowrap font-display text-base font-semibold tracking-tight text-ink transition-colors hover:text-lapis focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:text-xl"
        >
          {t(strings, "app.name")}
        </a>

        {/* Zone 2: Primary Navigation */}
        <nav
          aria-label={t(strings, "nav.aria_label")}
          className="flex min-w-0 items-center gap-2.5 text-[11px] font-medium text-ink-muted sm:gap-6 sm:text-sm"
        >
          <a
            href={`/${lang}/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "home", lang });
            }}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis ${
              route.view === "home" ? "text-ink underline underline-offset-4" : ""
            }`}
          >
            {t(strings, "nav.archive")}
          </a>
          <a
            href={`/${lang}/graph/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "graph", lang });
            }}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis ${
              route.view === "graph" ? "text-ink underline underline-offset-4" : ""
            }`}
          >
            {t(strings, "nav.graph")}
          </a>
          <a
            href={`/${lang}/contribute/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "contribute", lang });
            }}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis ${
              route.view === "contribute" ? "text-ink underline underline-offset-4" : ""
            }`}
          >
            {t(strings, "nav.contribute")}
          </a>
        </nav>

        {/* Zone 3: Language Override & Primary CTA */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <LanguageSelector
            locales={locales}
            selectedPreference={localePreference}
            deviceResolvedLocale={deviceResolvedLocale}
            strings={strings}
            onChangePreference={onChangeLocalePreference}
          />
          <a
            href={`/${lang}/contribute/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "contribute", lang });
            }}
            className="hidden shrink-0 whitespace-nowrap border border-ink bg-ink px-4 py-2 text-xs font-semibold tracking-wide text-paper transition-colors hover:border-lapis hover:bg-lapis focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:inline-block"
          >
            {t(strings, "nav.document_cta")}
          </a>
        </div>
      </div>
    </header>
  );
};
