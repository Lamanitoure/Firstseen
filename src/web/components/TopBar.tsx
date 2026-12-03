import React, { useEffect, useRef, useState } from "react";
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
  const [visible, setVisible] = useState(true);
  const lastYRef = useRef(0);
  const anchorYRef = useRef(0);
  const routeKey = `${route.view}:${route.view === "trend" || route.view === "trend-analysis" ? route.trendId : ""}`;

  useEffect(() => {
    const startY = Math.max(0, window.scrollY);
    lastYRef.current = startY;
    anchorYRef.current = startY;
    setVisible(true);

    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const lastY = lastYRef.current;

      if (currentY <= 48) {
        setVisible(true);
        lastYRef.current = currentY;
        anchorYRef.current = currentY;
        return;
      }

      if (
        (currentY > lastY && anchorYRef.current > lastY) ||
        (currentY < lastY && anchorYRef.current < lastY)
      ) {
        anchorYRef.current = lastY;
      }

      if (currentY - anchorYRef.current > 10) {
        setVisible(false);
      } else if (anchorYRef.current - currentY > 6) {
        setVisible(true);
      }

      lastYRef.current = currentY;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [routeKey]);

  useEffect(() => {
    if (route.view !== "trend" && route.view !== "trend-analysis") {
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
  }, [route.view, route.view === "trend" || route.view === "trend-analysis" ? route.trendId : ""]);

  return (
    <header
      onFocus={() => setVisible(true)}
      className={`sticky top-0 z-30 border-b border-hairline/80 bg-paper/85 backdrop-blur-xl transition-transform duration-200 ease-out will-change-transform ${
        visible ? "translate-y-0" : "-translate-y-full pointer-events-none"
      }`}
    >
      <div className="fs-container flex items-center justify-between gap-2 py-2.5 sm:gap-8 sm:py-3">
        {/* Zone 1: Single-line Brand Mark */}
        <a
          href={`/${lang}/`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ view: "home", lang });
          }}
          className="shrink-0 whitespace-nowrap font-display text-sm font-semibold tracking-tight text-ink transition-colors hover:text-lapis-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:text-lg"
        >
          <BrandMark label={t(strings, "app.name")} />
        </a>

        {/* Zone 2: Single-line Navigation */}
        <nav
          aria-label={t(strings, "nav.aria_label")}
          className="flex min-w-0 items-center gap-2 text-[11px] font-medium text-ink-muted sm:gap-6 sm:text-sm"
        >
          <a
            href={`/${lang}/`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "home", lang });
            }}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis ${
              route.view === "home"
                ? "font-semibold text-ink underline decoration-lapis decoration-2 underline-offset-[10px]"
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
                ? "font-semibold text-ink underline decoration-lapis decoration-2 underline-offset-[10px]"
                : ""
            }`}
          >
            {t(strings, "nav.graph")}
          </a>
          <a
            href={`/${lang}/contribute/?lane=dossier`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "contribute", lang, lane: "dossier" });
            }}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:hidden ${
              route.view === "contribute"
                ? "font-semibold text-ink underline decoration-lapis decoration-2 underline-offset-[10px]"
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
            href={`/${lang}/contribute/?lane=dossier`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ view: "contribute", lang, lane: "dossier" });
            }}
            className="fs-button-primary hidden shrink-0 whitespace-nowrap px-4 py-2 text-xs tracking-wide sm:inline-block"
          >
            {t(strings, "nav.document_cta")}
          </a>
        </div>
      </div>

      {(route.view === "trend" || route.view === "trend-analysis") && (
        <div
          aria-hidden="true"
          className="h-[2px] w-full origin-left bg-lapis transition-transform duration-150 ease-out rtl:origin-right"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      )}
    </header>
  );
};
