import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { normalizeUrl } from "../../core/normalize";
import { t } from "../i18n";
import type { AppConfig, ArchiveIndexPayload, RouteState } from "../types";
import { ArchiveFilterBar } from "./home/ArchiveFilterBar";
import {
  buildArchiveSearchEngine,
  collectAvailableCountries,
  collectAvailablePlatforms,
  filterArchiveTrends,
  getPublicTrends,
} from "./home/archiveSearch";
import { HeroOriginStage } from "./home/HeroOriginStage";
import { TrendCard } from "./home/TrendCard";
import { UnknownTrendPanel } from "./home/UnknownTrendPanel";

interface HomeExplorerProps {
  lang: string;
  config: AppConfig;
  indexData: ArchiveIndexPayload;
  strings: Record<string, string>;
  onNavigate: (next: RouteState) => void;
}

export const HomeExplorer: React.FC<HomeExplorerProps> = ({
  lang,
  config,
  indexData,
  strings,
  onNavigate,
}) => {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("all");
  const [certaintyFilter, setCertaintyFilter] = useState("all");
  const [conflictsOnly, setConflictsOnly] = useState(false);

  const publicTrends = useMemo(
    () => getPublicTrends(indexData.trends),
    [indexData.trends]
  );

  const availableCountries = useMemo(
    () => collectAvailableCountries(publicTrends),
    [publicTrends]
  );

  const availablePlatforms = useMemo(
    () => collectAvailablePlatforms(publicTrends),
    [publicTrends]
  );

  const searchEngine = useMemo(
    () => buildArchiveSearchEngine(publicTrends),
    [publicTrends]
  );

  const filteredTrends = useMemo(
    () =>
      filterArchiveTrends(
        publicTrends,
        indexData.urls,
        config.platforms,
        searchEngine,
        {
          query,
          kind: kindFilter,
          platform: platformFilter,
          country: countryFilter,
          certainty: certaintyFilter,
          conflictsOnly,
        }
      ),
    [
      publicTrends,
      indexData.urls,
      config.platforms,
      searchEngine,
      query,
      kindFilter,
      platformFilter,
      countryFilter,
      certaintyFilter,
      conflictsOnly,
    ]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setSubmittedQuery(trimmed);
    if (!trimmed) return;

    const canonical = normalizeUrl(trimmed, config.platforms);
    if (canonical && indexData.urls[canonical]) {
      onNavigate({ view: "trend", lang, trendId: indexData.urls[canonical] });
      return;
    }

    if (filteredTrends.length === 1) {
      onNavigate({ view: "trend", lang, trendId: filteredTrends[0].id });
    }
  };

  const hasActiveFilters =
    kindFilter !== "all" ||
    platformFilter !== "all" ||
    countryFilter !== "all" ||
    certaintyFilter !== "all" ||
    conflictsOnly;

  const resetFilters = () => {
    setKindFilter("all");
    setPlatformFilter("all");
    setCountryFilter("all");
    setCertaintyFilter("all");
    setConflictsOnly(false);
  };

  const showUnknownState =
    (query.trim().length > 0 || submittedQuery.length > 0) &&
    filteredTrends.length === 0;

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      {/* Split Editorial Hero + Live Darkroom t0 Origin Stage */}
      <section className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-7">
          <div>
            <p className="font-mono-tabular text-xs font-medium text-lapis-ink">
              t₀ · {t(strings, "home.kicker")}
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
              {t(strings, "home.title")}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
              {t(strings, "home.subtitle")}
            </p>

            <form onSubmit={handleSubmit} className="mt-7">
              <label htmlFor="archive-search-input" className="sr-only">
                {t(strings, "home.input_label")}
              </label>
              <div className="flex flex-col gap-2 rounded-2xl border border-hairline bg-surface p-2 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-3 px-3">
                  <Search
                    className="h-4 w-4 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="archive-search-input"
                    type="search"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      if (!e.target.value.trim()) setSubmittedQuery("");
                    }}
                    placeholder={t(strings, "home.input_placeholder")}
                    className="w-full bg-transparent py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none sm:text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="cursor-pointer whitespace-nowrap rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-lapis hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis"
                >
                  {t(strings, "home.submit")}
                </button>
              </div>
              <p className="mt-2.5 text-xs text-ink-muted">
                {t(strings, "unknown.privacy")}
              </p>
            </form>
          </div>
        </div>

        <div className="lg:col-span-5">
          <HeroOriginStage
            trends={publicTrends}
            lang={lang}
            config={config}
            strings={strings}
            onNavigate={onNavigate}
          />
        </div>
      </section>

      {/* Archive Filter Bar & Visual Card Grid */}
      <section
        aria-label={t(strings, "home.try")}
        className="mt-14 border-t border-hairline pt-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-ink">
            {t(strings, "home.try")}
            <span className="ms-2 font-mono-tabular text-sm font-normal text-ink-muted">
              ({filteredTrends.length})
            </span>
          </h2>

          <ArchiveFilterBar
            lang={lang}
            config={config}
            strings={strings}
            availablePlatforms={availablePlatforms}
            availableCountries={availableCountries}
            kindFilter={kindFilter}
            platformFilter={platformFilter}
            countryFilter={countryFilter}
            certaintyFilter={certaintyFilter}
            conflictsOnly={conflictsOnly}
            hasActiveFilters={hasActiveFilters}
            onChangeKind={setKindFilter}
            onChangePlatform={setPlatformFilter}
            onChangeCountry={setCountryFilter}
            onChangeCertainty={setCertaintyFilter}
            onToggleConflicts={() => setConflictsOnly((v) => !v)}
            onResetFilters={resetFilters}
          />
        </div>

        {showUnknownState ? (
          <UnknownTrendPanel
            lang={lang}
            query={query || submittedQuery}
            strings={strings}
            onNavigate={onNavigate}
          />
        ) : filteredTrends.length === 0 ? (
          <p className="mt-8 border border-hairline bg-surface p-6 text-sm text-ink-muted">
            {t(strings, "home.no_matches")}
          </p>
        ) : (
          <div
            key={`${kindFilter}-${platformFilter}-${countryFilter}-${certaintyFilter}-${conflictsOnly}-${query}`}
            className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {filteredTrends.map((trend, idx) => (
              <TrendCard
                key={trend.id}
                trend={trend}
                index={idx}
                lang={lang}
                config={config}
                strings={strings}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
