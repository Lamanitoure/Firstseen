import React, { useCallback, useEffect, useMemo, useState } from "react";
import { negotiateLocale } from "../core/iso";
import { getDiscoveredLocales, getStrings, t } from "./i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  RouteState,
} from "./types";
import {
  AUTO_LOCALE_OPTION,
  buildRoutePath,
  FALLBACK_DEFAULT_LOCALE,
  getDevicePreferredLocales,
  parsePathname,
  readStoredLocale,
  writeStoredLocale,
} from "./utils/localePreference";
import { registerWebMcpTools } from "./webmcp";
import { ContributeBuilder } from "./components/ContributeBuilder";
import { GlobalGraphExplorer } from "./components/GlobalGraphExplorer";
import { HomeExplorer } from "./components/HomeExplorer";
import { StoryView } from "./components/StoryView";
import { TopBar } from "./components/TopBar";

export const App: React.FC = () => {
  const locales = useMemo(() => getDiscoveredLocales(), []);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [indexData, setIndexData] = useState<ArchiveIndexPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [localePreference, setLocalePreference] = useState<string | null>(() =>
    readStoredLocale(locales)
  );

  const [route, setRoute] = useState<RouteState>(
    () =>
      parsePathname(window.location.pathname, locales, FALLBACK_DEFAULT_LOCALE)
        .route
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
        const stored = readStoredLocale(active);
        setLocalePreference(stored);

        const parsed = parsePathname(
          window.location.pathname,
          active,
          cfg.default_locale,
          { storedLocale: stored }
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
      const active =
        locales.length > 0 ? locales : (indexData?.locales ?? locales);
      const def = config?.default_locale ?? FALLBACK_DEFAULT_LOCALE;
      setRoute(parsePathname(window.location.pathname, active, def).route);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [config?.default_locale, indexData?.locales, locales]);

  const defaultLocale = config?.default_locale ?? FALLBACK_DEFAULT_LOCALE;
  const activeLocales = useMemo(
    () => (locales.length > 0 ? locales : (indexData?.locales ?? [])),
    [locales, indexData?.locales]
  );

  const deviceResolvedLocale = useMemo(
    () =>
      negotiateLocale(
        getDevicePreferredLocales(),
        activeLocales,
        defaultLocale
      ),
    [activeLocales, defaultLocale]
  );

  const strings = useMemo(
    () => getStrings(route.lang, defaultLocale),
    [route.lang, defaultLocale]
  );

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

  const changeLocalePreference = useCallback(
    (nextLocale: string | null) => {
      writeStoredLocale(nextLocale, activeLocales);
      setLocalePreference(nextLocale);
      const targetLang =
        nextLocale && activeLocales.includes(nextLocale)
          ? nextLocale
          : deviceResolvedLocale;
      navigate({ ...route, lang: targetLang });
    },
    [activeLocales, deviceResolvedLocale, navigate, route]
  );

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

  const selectorPreference =
    localePreference !== null
      ? localePreference
      : route.lang === deviceResolvedLocale
        ? AUTO_LOCALE_OPTION
        : route.lang;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <TopBar
        lang={route.lang}
        locales={activeLocales}
        localePreference={
          selectorPreference === AUTO_LOCALE_OPTION ? null : selectorPreference
        }
        deviceResolvedLocale={deviceResolvedLocale}
        route={route}
        strings={strings}
        onNavigate={navigate}
        onChangeLocalePreference={changeLocalePreference}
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
