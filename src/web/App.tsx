import React, { useCallback, useEffect, useMemo, useState } from "react";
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

function parsePathname(
  pathname: string,
  locales: string[],
  defaultLocale: string
): RouteState {
  const parts = pathname.split("/").filter(Boolean);
  let lang = defaultLocale;
  let offset = 0;

  if (parts[0] && locales.includes(parts[0])) {
    lang = parts[0];
    offset = 1;
  }

  const section = parts[offset];
  const slug = parts[offset + 1];

  if (section === "trend" && slug) {
    return { view: "trend", lang, trendId: decodeURIComponent(slug) };
  }
  if (section === "graph") {
    return { view: "graph", lang };
  }
  if (section === "contribute") {
    return { view: "contribute", lang };
  }
  return { view: "home", lang };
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

  const [route, setRoute] = useState<RouteState>(() =>
    parsePathname(window.location.pathname, locales, locales[0] ?? "")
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

        const parsed = parsePathname(
          window.location.pathname,
          locales.length > 0 ? locales : idx.locales,
          cfg.default_locale
        );
        setRoute(parsed);

        const expectedPath = buildRoutePath(parsed);
        if (window.location.pathname === "/") {
          window.history.replaceState(null, "", expectedPath);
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
      setRoute(parsePathname(window.location.pathname, locales, def));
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

  const switchLanguage = useCallback(
    (nextLang: string) => {
      navigate({ ...route, lang: nextLang });
    },
    [navigate, route]
  );

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t(strings, "app.name")}
        </h1>
        <p className="mt-3 font-mono-tabular text-sm text-ochre">
          {loadError === "__LOAD_FAILED__"
            ? t(strings, "error.load_failed")
            : loadError}
        </p>
      </div>
    );
  }

  if (!config || !indexData) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-20">
        <p className="font-mono-tabular text-sm text-ink-muted">
          {t(strings, "app.loading", "…")}
        </p>
      </div>
    );
  }

  const activeLocales =
    locales.length > 0 ? locales : indexData.locales;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <TopBar
        lang={route.lang}
        locales={activeLocales}
        route={route}
        strings={strings}
        onNavigate={navigate}
        onSwitchLanguage={switchLanguage}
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
