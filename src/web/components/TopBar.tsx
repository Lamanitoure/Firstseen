import React, { useEffect, useState } from "react";
import { t } from "../i18n";
import type { RouteState } from "../types";
import { BrandMark } from "./BrandMark";
import { LanguageSelector } from "./LanguageSelector";
import { ThemeToggle } from "./ThemeToggle";

interface TopBarProps {
  lang: string;
  defaultLocale: string;
  locales: string[];
  route: RouteState;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
  onChangeLocale: (nextLocale: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  defaultLocale,
  locales,
  route,
  strings,
  onNavigate,
  onChangeLocale,
}) => {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    if (route.view !== "trend") {
      setScrollProgress(0);
      return;
    }
    const update = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(doc.scrollHeight - window.innerHeight, 1);
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [route.view, route.view === "trend" ? route.trendId : ""]);

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-2.5 py-2.5 sm:gap-8 sm:px-8 sm:py-3.5">
        {/* Zone 1: Single-line Brand Mark */}
        <a
          href={`/${lang}/`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ view: "home", lang });
          }}
          className="shrink-0 whitespace-nowrap font-display text-sm font-semibold tracking-tight text-ink transition-colors hover:text-lapis-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:text-xl"
        >
          <BrandMark label={t(strings, "app.name")} />
        </a>

        {/* Zone 2: Single-line Navigation */}
        <nav
          aria-label={t(strings, "nav.aria_label")}
          className="flex min-w-0 items-center gap-2 text-[11px] font-medium text-ink-muted sm:gap-7 sm:text-sm"
        >
          <a
            href={`/${lang}/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "home", lang });
            }}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis ${
              route.view === "home"
                ? "font-semibold text-ink underline decoration-lapis decoration-2 underline-offset-8"
                : ""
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
              route.view === "graph"
                ? "font-semibold text-ink underline decoration-lapis decoration-2 underline-offset-8"
                : ""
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
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:hidden ${
              route.view === "contribute"
                ? "font-semibold text-ink underline decoration-lapis decoration-2 underline-offset-8"
                : ""
            }`}
          >
            {t(strings, "nav.contribute")}
          </a>
        </nav>

        {/* Zone 3: Theme, Locale & Primary CTA */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <ThemeToggle strings={strings} />
          <LanguageSelector
            lang={lang}
            defaultLocale={defaultLocale}
            locales={locales}
            strings={strings}
            onChangeLocale={onChangeLocale}
          />
          <a
            href={`/${lang}/contribute/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "contribute", lang });
            }}
            className="hidden shrink-0 whitespace-nowrap bg-ink px-4 py-2 text-xs font-semibold tracking-wide text-paper transition-colors hover:bg-lapis hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:inline-block"
          >
            {t(strings, "nav.document_cta")}
          </a>
        </div>
      </div>

      {route.view === "trend" && (
        <div
          aria-hidden="true"
          className="h-[2px] w-full origin-left bg-lapis transition-transform duration-150 ease-out rtl:origin-right"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      )}
    </header>
  );
};
