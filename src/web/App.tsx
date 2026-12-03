import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getLocaleDirection } from "../core/iso";
import { getDiscoveredLocales, getStrings, t } from "./i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  RouteState,
} from "./types";
import {
  buildRoutePath,
  FALLBACK_DEFAULT_LOCALE,
  parsePathname,
  readStoredLocale,
  writeStoredLocale,
} from "./utils/localePreference";
import { applyDocumentSeo } from "./utils/documentSeo";
import { AppFooter } from "./components/AppFooter";
import { HomeExplorer } from "./components/HomeExplorer";
import { TopBar } from "./components/TopBar";

const GlobalGraphExplorer = React.lazy(async () => ({
  default: (await import("./components/GlobalGraphExplorer")).GlobalGraphExplorer,
}));
const StoryView = React.lazy(async () => ({
  default: (await import("./components/StoryView")).StoryView,
}));
const StoryAnalysisView = React.lazy(async () => ({
  default: (await import("./components/StoryAnalysisView")).StoryAnalysisView,
}));
const ContributeBuilder = React.lazy(async () => ({
  default: (await import("./components/ContributeBuilder")).ContributeBuilder,
}));
const SignalStatusView = React.lazy(async () => ({
  default: (await import("./components/contribute/SignalStatusView")).SignalStatusView,
}));
const SubmissionStatusView = React.lazy(async () => ({
  default: (await import("./components/contribute/SubmissionStatusView")).SubmissionStatusView,
}));
const ModerationView = React.lazy(async () => ({
  default: (await import("./components/moderation/ModerationView")).ModerationView,
}));

const RouteLoading: React.FC = () => (
  <div className="fs-container py-16 font-mono-tabular text-sm text-ink-muted">…</div>
);

export const App: React.FC = () => {
  const locales = useMemo(() => getDiscoveredLocales(), []);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [indexData, setIndexData] = useState<ArchiveIndexPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moderationToken, setModerationToken] = useState<string | null>(null);

  const [route, setRoute] = useState<RouteState>(
    () =>
      parsePathname(window.location.pathname, locales, FALLBACK_DEFAULT_LOCALE, {
        search: window.location.search,
        hash: window.location.hash,
      }).route
  );

  const refreshIndex = useCallback(() => {
    fetch("/data/index.json")
      .then((r) => (r.ok ? (r.json() as Promise<ArchiveIndexPayload>) : null))
      .then((idx) => {
        if (idx) setIndexData(idx);
      })
      .catch(() => {});
  }, []);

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

        const parsed = parsePathname(
          window.location.pathname,
          active,
          cfg.default_locale,
          {
            storedLocale: stored,
            search: window.location.search,
            hash: window.location.hash,
          }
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
      setRoute(
        parsePathname(window.location.pathname, active, def, {
          search: window.location.search,
          hash: window.location.hash,
        }).route
      );
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [config?.default_locale, indexData?.locales, locales]);

  const defaultLocale = config?.default_locale ?? FALLBACK_DEFAULT_LOCALE;
  const activeLocales = useMemo(
    () => (locales.length > 0 ? locales : (indexData?.locales ?? [])),
    [locales, indexData?.locales]
  );

  const strings = useMemo(
    () => getStrings(route.lang, defaultLocale),
    [route.lang, defaultLocale]
  );

  useEffect(() => {
    document.documentElement.lang = route.lang;
    document.documentElement.dir = getLocaleDirection(route.lang);
    const appName = t(strings, "app.name");
    const origin = window.location.origin;
    const interpretation = t(
      strings,
      "policy.interpretation",
      config?.interpretation ?? ""
    );

    if (route.view === "home") {
      applyDocumentSeo({
        title: `${appName} — ${t(strings, "home.title")}`,
        description: t(strings, "home.subtitle", interpretation),
        canonicalUrl: `${origin}/${route.lang}/`,
        lang: route.lang,
        siteName: appName,
        ogType: "website",
        robots: null,
      });
    } else if (route.view === "graph") {
      applyDocumentSeo({
        title: `${t(strings, "global_graph.title")} — ${appName}`,
        description: t(strings, "global_graph.subtitle", interpretation),
        canonicalUrl: `${origin}/${route.lang}/graph/`,
        lang: route.lang,
        siteName: appName,
        ogType: "website",
        robots: null,
      });
    } else if (route.view === "contribute") {
      applyDocumentSeo({
        title: `${t(strings, "contribute.title")} — ${appName}`,
        description: t(strings, "contribute.subtitle", interpretation),
        canonicalUrl: `${origin}/${route.lang}/contribute/`,
        lang: route.lang,
        siteName: appName,
        ogType: "website",
        robots: null,
      });
    } else if (route.view === "signal-status") {
      applyDocumentSeo({
        title: `${t(strings, "signal.status_title")} — ${appName}`,
        description: interpretation,
        canonicalUrl: `${origin}/${route.lang}/signal/${encodeURIComponent(route.trackingId)}/`,
        lang: route.lang,
        siteName: appName,
        ogType: "website",
        robots: "noindex,nofollow",
      });
    } else if (route.view === "submission-status") {
      applyDocumentSeo({
        title: `${t(strings, "contribute.status_title")} — ${appName}`,
        description: interpretation,
        canonicalUrl: `${origin}/${route.lang}/submission/${encodeURIComponent(route.trackingId)}/`,
        lang: route.lang,
        siteName: appName,
        ogType: "website",
        robots: "noindex,nofollow",
      });
    } else if (route.view === "moderation") {
      applyDocumentSeo({
        title: `${t(strings, "moderation.title")} — ${appName}`,
        description: interpretation,
        canonicalUrl: `${origin}/${route.lang}/moderation/`,
        lang: route.lang,
        siteName: appName,
        ogType: "website",
        robots: "noindex,nofollow",
      });
    }
  }, [route, strings, config?.interpretation]);

  useEffect(() => {
    if (!config || !indexData) return;
    if (!("modelContext" in navigator)) return;

    let active = true;
    let unregister: (() => void) | undefined;

    void import("./webmcp").then(({ registerWebMcpTools }) => {
      if (!active) return;
      unregister = registerWebMcpTools(
        indexData,
        config,
        route.lang,
        t(strings, "policy.interpretation", config.interpretation)
      );
    });

    return () => {
      active = false;
      unregister?.();
    };
  }, [config, indexData, route.lang, strings]);

  const navigate = useCallback((next: RouteState) => {
    const nextPath = buildRoutePath(next);
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== nextPath) {
      window.history.pushState(null, "", nextPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const changeLocale = useCallback(
    (nextLocale: string) => {
      if (!activeLocales.includes(nextLocale)) return;
      writeStoredLocale(nextLocale, activeLocales);
      navigate({ ...route, lang: nextLocale });
    },
    [activeLocales, navigate, route]
  );

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
        <div className="max-w-md border border-hairline bg-surface p-6 text-center">
          <h1 className="font-display text-xl font-semibold">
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

  const routeKey =
    route.view === "trend" || route.view === "trend-analysis"
      ? `${route.view}-${route.trendId}-${route.lang}`
      : route.view === "contribute"
        ? `contribute-${route.lane ?? "auto"}-${route.mode ?? "new"}-${route.trendId ?? "none"}-${route.signalId ?? "none"}-${route.prefillUrl ?? ""}-${route.lang}`
        : `${route.view}-${route.lang}`;

  return (
    <div className="fs-app-shell flex min-h-screen flex-col text-ink">
      <TopBar
        lang={route.lang}
        defaultLocale={defaultLocale}
        locales={activeLocales}
        route={route}
        strings={strings}
        onNavigate={navigate}
        onChangeLocale={changeLocale}
      />

      <main className="flex-1">
        <div key={routeKey} className="animate-view-enter">
          {route.view === "home" && (
            <HomeExplorer
              lang={route.lang}
              config={config}
              indexData={indexData}
              strings={strings}
              onNavigate={navigate}
            />
          )}

          <React.Suspense fallback={<RouteLoading />}>
            {route.view === "trend" && (
              <StoryView
                trendId={route.trendId}
                lang={route.lang}
                config={config}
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

            {route.view === "trend-analysis" && (
              <StoryAnalysisView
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
                indexData={indexData}
                strings={strings}
                initialLane={route.lane}
                prefillUrl={route.prefillUrl}
                initialMode={route.mode}
                targetTrendId={route.trendId}
                signalId={route.signalId}
                signalPrefill={route.signalPrefill}
                onNavigate={navigate}
              />
            )}

            {route.view === "signal-status" && (
              <SignalStatusView
                lang={route.lang}
                strings={strings}
                trackingId={route.trackingId}
                accessToken={route.accessToken}
                onNavigate={navigate}
              />
            )}

            {route.view === "submission-status" && (
              <SubmissionStatusView
                lang={route.lang}
                strings={strings}
                trackingId={route.trackingId}
                accessToken={route.accessToken}
                onNavigate={navigate}
              />
            )}

            {route.view === "moderation" && (
              <ModerationView
                lang={route.lang}
                strings={strings}
                token={moderationToken}
                onTokenChange={setModerationToken}
                onArchiveUpdated={refreshIndex}
                onNavigate={navigate}
              />
            )}
          </React.Suspense>
        </div>
      </main>

      <AppFooter strings={strings} />
    </div>
  );
};
