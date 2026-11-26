import React, { useMemo, useState } from "react";
import MiniSearch from "minisearch";
import { ArrowRight, Search } from "lucide-react";
import { getCountryName, pickLocalizedText } from "../../core/iso";
import { normalizeUrl } from "../../core/normalize";
import { t } from "../i18n";
import type { AppConfig, ArchiveIndexPayload, RouteState } from "../types";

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
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [countryFilter, setCountryFilter] = useState<string>("all");
  const [certaintyFilter, setCertaintyFilter] = useState<string>("all");
  const [conflictsOnly, setConflictsOnly] = useState<boolean>(false);

  const availableCountries = useMemo(() => {
    const codes = new Set<string>();
    for (const item of indexData.trends) {
      for (const c of item.countries) {
        codes.add(c);
      }
    }
    return Array.from(codes).sort();
  }, [indexData.trends]);

  const searchEngine = useMemo(() => {
    const ms = new MiniSearch<{
      id: string;
      namesText: string;
      aliasesText: string;
      creatorsText: string;
      summaryText: string;
      motifsText: string;
    }>({
      fields: ["namesText", "aliasesText", "creatorsText", "summaryText", "motifsText"],
      storeFields: ["id"],
      searchOptions: {
        prefix: true,
        fuzzy: 0.2,
        boost: { namesText: 3, aliasesText: 2, creatorsText: 1.5 },
      },
    });
    ms.addAll(
      indexData.trends.map((item) => ({
        id: item.id,
        namesText: Object.values(item.names).join(" "),
        aliasesText: item.aliases.join(" "),
        creatorsText: item.creators.map((c) => c.display).join(" "),
        summaryText: Object.values(item.summary).join(" "),
        motifsText: item.motifs.join(" "),
      }))
    );
    return ms;
  }, [indexData]);

  const matchingIds = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return null;

    const canonical = normalizeUrl(trimmed, config.platforms);
    if (canonical && indexData.urls[canonical]) {
      return new Set([indexData.urls[canonical]]);
    }

    const lower = trimmed.toLowerCase();
    const directMatches = indexData.trends
      .filter(
        (tr) =>
          tr.id.toLowerCase().includes(lower) ||
          Object.values(tr.names).some((n) => n.toLowerCase().includes(lower)) ||
          tr.aliases.some((a) => a.toLowerCase().includes(lower)) ||
          tr.creators.some((c) => c.display.toLowerCase().includes(lower))
      )
      .map((tr) => tr.id);

    const fuzzyHits = searchEngine.search(trimmed).map((hit) => String(hit.id));
    return new Set([...directMatches, ...fuzzyHits]);
  }, [query, config.platforms, indexData, searchEngine]);

  const filteredTrends = useMemo(() => {
    return indexData.trends.filter((item) => {
      if (matchingIds && !matchingIds.has(item.id)) return false;
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (platformFilter !== "all" && !item.platforms.includes(platformFilter)) {
        return false;
      }
      if (countryFilter !== "all" && !item.countries.includes(countryFilter)) {
        return false;
      }
      if (certaintyFilter !== "all" && !item.certainties.includes(certaintyFilter)) {
        return false;
      }
      if (conflictsOnly && !item.has_conflict) return false;
      return true;
    });
  }, [
    indexData.trends,
    matchingIds,
    kindFilter,
    platformFilter,
    countryFilter,
    certaintyFilter,
    conflictsOnly,
  ]);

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

  const showUnknownState =
    (query.trim().length > 0 || submittedQuery.length > 0) &&
    filteredTrends.length === 0;

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      {/* Centered Archival Search Stage */}
      <section className="mx-auto max-w-3xl text-center">
        <p className="font-mono-tabular text-xs font-medium uppercase tracking-widest text-lapis">
          {t(strings, "home.kicker")}
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          {t(strings, "home.title")}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
          {t(strings, "home.subtitle")}
        </p>

        <form onSubmit={handleSubmit} className="mt-8">
          <label htmlFor="archive-search-input" className="sr-only">
            {t(strings, "home.input_label")}
          </label>
          <div className="flex flex-col gap-2 border border-hairline bg-white p-2 shadow-xs sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-3 px-3">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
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
              className="cursor-pointer bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-lapis focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis"
            >
              {t(strings, "home.submit")}
            </button>
          </div>
          <p className="mt-2.5 text-xs text-ink-muted">
            {t(strings, "unknown.privacy")}
          </p>
        </form>
      </section>

      {/* Filter Bar — driven dynamically by data/config.yaml */}
      <section
        aria-label={t(strings, "home.try")}
        className="mt-12 border-t border-hairline pt-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-ink">
            {t(strings, "home.try")}
            <span className="ml-2 font-mono-tabular text-sm font-normal text-ink-muted">
              ({filteredTrends.length})
            </span>
          </h2>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {/* Kind Filter */}
            <div className="flex flex-wrap items-center gap-1 border border-hairline bg-stone-warm/60 p-1">
              <span className="px-2 font-medium text-ink-muted">
                {t(strings, "home.filter_kind")}:
              </span>
              <button
                type="button"
                onClick={() => setKindFilter("all")}
                aria-pressed={kindFilter === "all"}
                className={`cursor-pointer px-2.5 py-1 transition-colors ${
                  kindFilter === "all"
                    ? "bg-ink font-semibold text-paper"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {t(strings, "home.filter_all")}
              </button>
              {config.taxonomy.kinds.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKindFilter(k.id)}
                  aria-pressed={kindFilter === k.id}
                  className={`cursor-pointer px-2.5 py-1 transition-colors ${
                    kindFilter === k.id
                      ? "bg-ink font-semibold text-paper"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {t(strings, `kind.${k.id}`, k.id)}
                </button>
              ))}
            </div>

            {/* Platform Select */}
            <label className="flex items-center gap-2 border border-hairline bg-stone-warm/60 px-2.5 py-1.5 text-ink-muted">
              <span>{t(strings, "home.filter_platform")}:</span>
              <select
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value)}
                className="bg-transparent font-medium text-ink focus:outline-none"
              >
                <option value="all">{t(strings, "home.filter_all")}</option>
                {config.platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            {/* Country Select (derived dynamically from archive ISO codes) */}
            {availableCountries.length > 0 && (
              <label className="flex items-center gap-2 border border-hairline bg-stone-warm/60 px-2.5 py-1.5 text-ink-muted">
                <span>{t(strings, "home.filter_country")}:</span>
                <select
                  value={countryFilter}
                  onChange={(e) => setCountryFilter(e.target.value)}
                  className="bg-transparent font-medium text-ink focus:outline-none"
                >
                  <option value="all">{t(strings, "home.filter_all")}</option>
                  {availableCountries.map((code) => (
                    <option key={code} value={code}>
                      {getCountryName(code, lang)} ({code})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Certainty Select */}
            <label className="flex items-center gap-2 border border-hairline bg-stone-warm/60 px-2.5 py-1.5 text-ink-muted">
              <span>{t(strings, "home.filter_certainty")}:</span>
              <select
                value={certaintyFilter}
                onChange={(e) => setCertaintyFilter(e.target.value)}
                className="bg-transparent font-medium text-ink focus:outline-none"
              >
                <option value="all">{t(strings, "home.filter_all")}</option>
                {config.taxonomy.certainty_levels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(strings, `certainty.${c.id}`, c.id)}
                  </option>
                ))}
              </select>
            </label>

            {/* Conflict Toggle */}
            <button
              type="button"
              onClick={() => setConflictsOnly((v) => !v)}
              aria-pressed={conflictsOnly}
              className={`cursor-pointer border px-3 py-1.5 font-medium transition-colors ${
                conflictsOnly
                  ? "border-ochre bg-ochre text-paper"
                  : "border-hairline bg-stone-warm/60 text-ink-muted hover:text-ink"
              }`}
            >
              {t(strings, "home.filter_conflicts_only")}
            </button>
          </div>
        </div>

        {/* Honest Unknown State */}
        {showUnknownState ? (
          <div className="mt-8 border border-hairline bg-stone-warm/60 p-8 text-left">
            <h3 className="font-display text-2xl font-semibold text-ink">
              {t(strings, "unknown.title")}
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {t(strings, "unknown.text")}
            </p>
            <div className="mt-6 border-t border-hairline pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink">
                {t(strings, "unknown.give_title")}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {t(strings, "unknown.give_text")}
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ view: "contribute", lang })}
                className="mt-5 inline-flex cursor-pointer items-center gap-2 border border-ink bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:border-lapis"
              >
                <span>{t(strings, "unknown.cta")}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : filteredTrends.length === 0 ? (
          <p className="mt-8 border border-hairline bg-stone-warm/40 p-6 text-sm text-ink-muted">
            {t(strings, "home.no_matches")}
          </p>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredTrends.map((trend) => {
              const title = pickLocalizedText(
                trend.names,
                lang,
                config.default_locale
              );
              const summary = pickLocalizedText(
                trend.summary,
                lang,
                config.default_locale
              );
              const firstCountryName = trend.first_country
                ? getCountryName(trend.first_country, lang)
                : "";
              const kindLabel = t(strings, `kind.${trend.kind}`, trend.kind);

              return (
                <article
                  key={trend.id}
                  className="group flex flex-col justify-between border border-hairline bg-white p-6 transition-colors hover:border-ink/40"
                >
                  <div>
                    {/* Zero-pill typographic metadata line */}
                    <p className="font-mono-tabular text-xs text-ink-muted">
                      <span className="uppercase text-lapis">{kindLabel}</span>
                      {trend.first_date && (
                        <>
                          <span> · </span>
                          <span>{trend.first_date}</span>
                        </>
                      )}
                      {firstCountryName && (
                        <>
                          <span> · </span>
                          <span>{firstCountryName}</span>
                        </>
                      )}
                    </p>

                    <h3 className="mt-3 font-display text-2xl font-semibold text-ink">
                      <a
                        href={`/${lang}/trend/${trend.id}/`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate({ view: "trend", lang, trendId: trend.id });
                        }}
                        className="transition-colors group-hover:text-lapis focus:outline-none focus-visible:underline"
                      >
                        {title}
                      </a>
                    </h3>

                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-ink-muted">
                      {summary}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-hairline pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-ink-muted">
                      <span>
                        {trend.countries_count} {t(strings, "home.countries_count")} ·{" "}
                        {trend.steps_count} {t(strings, "home.steps_count")}
                      </span>
                      {trend.has_conflict && (
                        <span className="font-sans font-medium text-ochre">
                          {t(strings, "home.conflict_flag")}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
