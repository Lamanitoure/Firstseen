import React from "react";
import { formatLanguageLabel } from "../../core/iso";
import { t } from "../i18n";
import type { RouteState } from "../types";

interface TopBarProps {
  lang: string;
  locales: string[];
  route: RouteState;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
  onSwitchLanguage: (nextLang: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  locales,
  route,
  strings,
  onNavigate,
  onSwitchLanguage,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-8 sm:py-4">
        {/* Zone 1: Brand Wordmark */}
        <a
          href={`/${lang}/`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ view: "home", lang });
          }}
          className="shrink-0 whitespace-nowrap font-display text-lg font-semibold tracking-tight text-ink transition-colors hover:text-lapis focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:text-xl"
        >
          {t(strings, "app.name")}
        </a>

        {/* Zone 2: Navigation & Auto-discovered Language Switcher */}
        <nav
          aria-label={t(strings, "nav.aria_label")}
          className="flex min-w-0 items-center gap-3 text-xs font-medium text-ink-muted sm:gap-5 sm:text-sm"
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

          <div
            className="flex shrink-0 items-center gap-1 border-l border-hairline pl-3 font-mono-tabular text-xs uppercase sm:pl-4"
            role="group"
            aria-label={t(strings, "lang.switch_label")}
          >
            {locales.map((code, idx) => {
              const accessibleName = formatLanguageLabel(code, lang);
              return (
                <React.Fragment key={code}>
                  {idx > 0 && <span className="text-hairline select-none">/</span>}
                  <button
                    type="button"
                    onClick={() => onSwitchLanguage(code)}
                    aria-pressed={code === lang}
                    aria-label={accessibleName || code.toUpperCase()}
                    title={accessibleName || code.toUpperCase()}
                    className={`cursor-pointer whitespace-nowrap px-1.5 py-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis ${
                      code === lang
                        ? "font-semibold text-lapis underline underline-offset-4"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {code}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </nav>

        {/* Zone 3: Primary CTA */}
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
    </header>
  );
};
