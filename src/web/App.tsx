import React, { useCallback, useEffect, useMemo, useState } from "react";
import { negotiateLocale } from "../core/iso";
import { getDiscoveredLocales, getStrings, t } from "./i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  RouteState,
} from "./types";
import { registerWebMcpTools } from "./webmcp";
import { ContributeBuilder } from "./components/ContributeBuilder";
import { GlobalGraphExplorer } from "./components/GlobalGraphExplorer";
import { HomeExplorer } from "./components/HomeExplorer";
import { StoryView } from "./components/StoryView";
import { TopBar } from "./components/TopBar";

function getDevicePreferredLocales(): string[] {
  if (typeof navigator === "undefined") return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return [...navigator.languages];
  }
  return navigator.language ? [navigator.language] : [];
}

function parsePathname(
  pathname: string,
  locales: string[],
  defaultLocale: string
): { route: RouteState; hasExplicitLocale: boolean } {
  const parts = pathname.split("/").filter(Boolean);
  let lang = negotiateLocale(getDevicePreferredLocales(), locales, defaultLocale);
  let offset = 0;
  let hasExplicitLocale = false;

  if (parts[0] && locales.includes(parts[0])) {
    lang = parts[0];
    offset = 1;
    hasExplicitLocale = true;
  }

  const section = parts[offset];
  const slug = parts[offset + 1];

  if (section === "trend" && slug) {
    return {
      route: { view: "trend", lang, trendId: decodeURIComponent(slug) },
      hasExplicitLocale,
    };
  }
  if (section === "graph") {
    return { route: { view: "graph", lang }, hasExplicitLocale };
  }
  if (section === "contribute") {
    return { route: { view: "contribute", lang }, hasExplicitLocale };
  }
  return { route: { view: "home", lang }, hasExplicitLocale };
}

function buildRoutePath(route: RouteState): string {
  if (route.view === "trend") {
    return `/${route.lang}/trend/${encodeURIComponent(route.trendId)}/`;
  }
  if (route.view === "graph") {
    return `/${route.lang}/graph/`;
  }
  if (route.view === "contribute") {
    return `/${route.lang}/contribute/`;
  }
  return `/${route.lang}/`;
}

export const App: React.FC = () => {
  const locales = useMemo(() => getDiscoveredLocales(), []);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [indexData, setIndexData] = useState<ArchiveIndexPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [route, setRoute] = useState<RouteState>(
    () => parsePathname(window.location.pathname, locales, locales[0] ?? "").route
  );

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetch("/data/config.json").then((r) => {
        if (!r.ok) throw new Error(`config.json (${r.status})`);
        return r.json() as Promise<AppConfig>;
      }),
      fetch("/data/index.json").then((r) => {
        if (!r.ok) throw new Error(`index.json (${r.status})`);
        return r.json() as Promise<ArchiveIndexPayload>;
      }),
    ])
      .then(([cfg, idx]) => {
        if (cancelled) return;
        setConfig(cfg);
        setIndexData(idx);

        const active = locales.length > 0 ? locales : idx.locales;
        const parsed = parsePathname(
          window.location.pathname,
          active,
          cfg.default_locale
        );
        setRoute(parsed.route);

        if (!parsed.hasExplicitLocale) {
          window.history.replaceState(null, "", buildRoutePath(parsed.route));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "__LOAD_FAILED__");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [locales]);

  useEffect(() => {
    const onPopState = () => {
      const def = config?.default_locale ?? locales[0] ?? "";
      setRoute(parsePathname(window.location.pathname, locales, def).route);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [config?.default_locale, locales]);

  const strings = useMemo(() => {
    const def = config?.default_locale ?? locales[0] ?? "";
    return getStrings(route.lang, def);
  }, [route.lang, config?.default_locale, locales]);

  useEffect(() => {
    document.documentElement.lang = route.lang;
    const appName = t(strings, "app.name");
    if (route.view === "home") {
      document.title = `${appName} — ${t(strings, "home.title")}`;
    } else if (route.view === "graph") {
      document.title = `${t(strings, "global_graph.title")} — ${appName}`;
    } else if (route.view === "contribute") {
      document.title = `${t(strings, "contribute.title")} — ${appName}`;
    }
  }, [route, strings]);

  useEffect(() => {
    if (!config || !indexData) return;
    return registerWebMcpTools(
      indexData,
      config,
      route.lang,
      t(strings, "policy.interpretation", config.interpretation)
    );
  }, [config, indexData, route.lang, strings]);

  const navigate = useCallback((next: RouteState) => {
    const nextPath = buildRoutePath(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, "", nextPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
        <div className="max-w-md border border-hairline bg-surface p-6 text-center">
          <h1 className="font-serif text-xl font-semibold">
            {t(strings, "app.name")}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {loadError === "__LOAD_FAILED__"
              ? t(strings, "error.load_failed")
              : `${t(strings, "error.load_failed")}: ${loadError}`}
          </p>
        </div>
      </div>
    );
  }

  if (!config || !indexData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-ink-muted">
        {t(strings, "app.loading")}
      </div>
    );
  }

  const activeLocales = locales.length > 0 ? locales : indexData.locales;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <TopBar
        lang={route.lang}
        route={route}
        strings={strings}
        onNavigate={navigate}
      />

      <main className="flex-1">
        {route.view === "home" && (
          <HomeExplorer
            lang={route.lang}
            config={config}
            indexData={indexData}
            strings={strings}
            onNavigate={navigate}
          />
        )}

        {route.view === "graph" && (
          <GlobalGraphExplorer
            lang={route.lang}
            config={config}
            indexData={indexData}
            strings={strings}
            onNavigate={navigate}
          />
        )}

        {route.view === "trend" && (
          <StoryView
            trendId={route.trendId}
            lang={route.lang}
            config={config}
            indexData={indexData}
            strings={strings}
            onNavigate={navigate}
          />
        )}

        {route.view === "contribute" && (
          <ContributeBuilder
            lang={route.lang}
            locales={activeLocales}
            config={config}
            strings={strings}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-hairline bg-stone-warm/40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-ink-muted sm:px-8">
          <div className="space-y-1">
            <p className="font-medium text-ink">
              {t(strings, "story.disclaimer")}
            </p>
            <p className="font-mono-tabular">{t(strings, "footer.license")}</p>
          </div>
          {config.repo_url && (
            <a
              href={`${config.repo_url.replace(/\/+$/, "")}/issues/new?template=correction-or-removal.yml`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 transition-colors hover:text-ink"
            >
              {t(strings, "footer.report")}
            </a>
          )}
        </div>
      </footer>
    </div>
  );
};
