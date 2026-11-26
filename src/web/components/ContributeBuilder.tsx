import React, { useMemo, useState } from "react";
import { dump as dumpYaml } from "js-yaml";
import { Check, Copy, ExternalLink } from "lucide-react";
import { getLanguageName } from "../../core/iso";
import { validateTrendObject } from "../../core/validator";
import { t } from "../i18n";
import type { AppConfig } from "../types";

interface ContributeBuilderProps {
  lang: string;
  locales: string[];
  config: AppConfig;
  strings: Record<string, string>;
}

function buildLocalizedRecord(
  values: Record<string, string>,
  defaultLocale: string,
  includeEmptyDefault: boolean
): Record<string, string> {
  const out: Record<string, string> = {};
  if (includeEmptyDefault) {
    out[defaultLocale] = (values[defaultLocale] ?? "").trim();
  }
  for (const [code, raw] of Object.entries(values)) {
    const trimmed = raw.trim();
    if (trimmed) {
      out[code] = trimmed;
    }
  }
  return out;
}

export const ContributeBuilder: React.FC<ContributeBuilderProps> = ({
  lang,
  locales,
  config,
  strings,
}) => {
  const orderedLocales = useMemo(() => {
    const rest = locales.filter((code) => code !== config.default_locale);
    return Array.from(new Set([config.default_locale, ...rest]));
  }, [locales, config.default_locale]);

  const [trendId, setTrendId] = useState("new-trend-id");
  const [kind, setKind] = useState(config.taxonomy.kinds[0]?.id ?? "");
  const [names, setNames] = useState<Record<string, string>>({});
  const [aliasesRaw, setAliasesRaw] = useState("");
  const [motifsRaw, setMotifsRaw] = useState("");
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [creatorDisplay, setCreatorDisplay] = useState("");
  const [stepTitles, setStepTitles] = useState<Record<string, string>>({});
  const [stepDescriptions, setStepDescriptions] = useState<Record<string, string>>({});
  const [platform, setPlatform] = useState(config.platforms[0]?.id ?? "");
  const [account, setAccount] = useState("");
  const [published, setPublished] = useState(() => new Date().toISOString().slice(0, 10));
  const [country, setCountry] = useState("");
  const [url, setUrl] = useState("");
  const [availability, setAvailability] = useState(
    config.taxonomy.availability_statuses[0]?.id ?? ""
  );
  const [archiveUrl, setArchiveUrl] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [certainty, setCertainty] = useState(
    config.taxonomy.certainty_levels[0]?.id ?? ""
  );
  const [copied, setCopied] = useState(false);

  const candidateObject = useMemo(() => {
    const localizedNames = buildLocalizedRecord(names, config.default_locale, true);
    const localizedSummary = buildLocalizedRecord(summaries, config.default_locale, true);
    const localizedStepTitle = buildLocalizedRecord(stepTitles, config.default_locale, true);
    const localizedStepDesc = buildLocalizedRecord(
      stepDescriptions,
      config.default_locale,
      false
    );

    const aliases = aliasesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const motifs = motifsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const content: Record<string, unknown> = {
      id: "c1",
      title: localizedStepTitle,
      ...(Object.keys(localizedStepDesc).length > 0
        ? { description: localizedStepDesc }
        : {}),
      platform,
      account: account.trim(),
      creator: "p1",
      published: published.trim(),
      date_precision: config.taxonomy.date_precision[0]?.id ?? "day",
      country: country.trim() ? country.trim().toUpperCase() : null,
      country_meaning: country.trim()
        ? config.taxonomy.country_meaning[0]?.id ?? "documented_in"
        : null,
      url: url.trim(),
      availability,
      derives_from: [],
      certainty,
      sources: [
        {
          url: sourceUrl.trim(),
          kind: config.taxonomy.source_kinds[0]?.id ?? "press",
          retrieved: new Date().toISOString().slice(0, 10),
        },
      ],
    };

    if (archiveUrl.trim()) {
      content.archive_url = archiveUrl.trim();
    }

    return {
      id: trendId.trim(),
      kind,
      names: localizedNames,
      aliases,
      motifs,
      summary: localizedSummary,
      creators: [{ id: "p1", display: creatorDisplay.trim() }],
      contents: [content],
      claims: [],
    };
  }, [
    trendId,
    kind,
    names,
    aliasesRaw,
    motifsRaw,
    summaries,
    creatorDisplay,
    stepTitles,
    stepDescriptions,
    platform,
    account,
    published,
    country,
    url,
    availability,
    archiveUrl,
    sourceUrl,
    certainty,
    config,
  ]);

  const validation = useMemo(
    () => validateTrendObject(candidateObject, config),
    [candidateObject, config]
  );

  const yamlOutput = useMemo(
    () => dumpYaml(candidateObject, { lineWidth: 100, noRefs: true }),
    [candidateObject]
  );

  const issueHref = useMemo(() => {
    if (!config.repo_url) return null;
    const defaultName = (names[config.default_locale] ?? "").trim() || trendId.trim();
    const title = encodeURIComponent(`[Trend] ${defaultName}`);
    const body = encodeURIComponent(
      `\`\`\`yaml\n${yamlOutput}\`\`\``
    );
    return `${config.repo_url.replace(/\/+$/, "")}/issues/new?title=${title}&body=${body}`;
  }, [config.repo_url, config.default_locale, names, trendId, yamlOutput]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const localeTag = (code: string) =>
    code === config.default_locale
      ? t(strings, "contribute.required_tag")
      : t(strings, "contribute.optional_tag");

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-ink">
          {t(strings, "contribute.title")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
          {t(strings, "contribute.subtitle")}
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        {/* Form Inputs */}
        <form
          onSubmit={(e) => e.preventDefault()}
          className="space-y-5 border border-hairline bg-white p-6 lg:col-span-7"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.trend_id")}
              <input
                type="text"
                value={trendId}
                onChange={(e) => setTrendId(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.kind")}
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              >
                {config.taxonomy.kinds.map((k) => (
                  <option key={k.id} value={k.id}>
                    {t(strings, `kind.${k.id}`, k.id)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Dynamic localized trend names */}
          <div className="grid gap-4 sm:grid-cols-2">
            {orderedLocales.map((code) => (
              <label key={`name-${code}`} className="block text-xs font-medium text-ink">
                {t(strings, "contribute.trend_name")} — {getLanguageName(code, lang)} (
                {localeTag(code)})
                <input
                  type="text"
                  value={names[code] ?? ""}
                  onChange={(e) =>
                    setNames((prev) => ({ ...prev, [code]: e.target.value }))
                  }
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </label>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.aliases")}
              <input
                type="text"
                value={aliasesRaw}
                onChange={(e) => setAliasesRaw(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.motifs")}
              <input
                type="text"
                value={motifsRaw}
                onChange={(e) => setMotifsRaw(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          </div>

          {/* Dynamic localized summaries */}
          <div className="grid gap-4 sm:grid-cols-2">
            {orderedLocales.map((code) => (
              <label key={`summary-${code}`} className="block text-xs font-medium text-ink">
                {t(strings, "contribute.summary")} — {getLanguageName(code, lang)} (
                {localeTag(code)})
                <textarea
                  rows={2}
                  value={summaries[code] ?? ""}
                  onChange={(e) =>
                    setSummaries((prev) => ({ ...prev, [code]: e.target.value }))
                  }
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </label>
            ))}
          </div>

          <div className="border-t border-hairline pt-5">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.creator_name")}
              <input
                type="text"
                value={creatorDisplay}
                onChange={(e) => setCreatorDisplay(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          </div>

          {/* Dynamic localized first clip titles & context */}
          <div className="grid gap-4 sm:grid-cols-2">
            {orderedLocales.map((code) => (
              <label key={`step-title-${code}`} className="block text-xs font-medium text-ink">
                {t(strings, "contribute.step_title")} — {getLanguageName(code, lang)} (
                {localeTag(code)})
                <input
                  type="text"
                  value={stepTitles[code] ?? ""}
                  onChange={(e) =>
                    setStepTitles((prev) => ({ ...prev, [code]: e.target.value }))
                  }
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </label>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {orderedLocales.map((code) => (
              <label key={`step-desc-${code}`} className="block text-xs font-medium text-ink">
                {t(strings, "contribute.step_description")} — {getLanguageName(code, lang)}
                <textarea
                  rows={2}
                  value={stepDescriptions[code] ?? ""}
                  onChange={(e) =>
                    setStepDescriptions((prev) => ({
                      ...prev,
                      [code]: e.target.value,
                    }))
                  }
                  className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </label>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.platform")}
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              >
                {config.platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.account")}
              <input
                type="text"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="@handle"
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.published")}
              <input
                type="text"
                value={published}
                onChange={(e) => setPublished(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.country")}
              <input
                type="text"
                maxLength={2}
                value={country}
                onChange={(e) => setCountry(e.target.value.toUpperCase())}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm uppercase text-ink focus:border-lapis focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.availability")}
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              >
                {config.taxonomy.availability_statuses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {t(strings, `availability.${a.id}`, a.id)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.certainty")}
              <select
                value={certainty}
                onChange={(e) => setCertainty(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              >
                {config.taxonomy.certainty_levels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(strings, `certainty.${c.id}`, c.id)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.url")}
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.archive_url")}
              <input
                type="url"
                value={archiveUrl}
                onChange={(e) => setArchiveUrl(e.target.value)}
                placeholder="https://"
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.source_url")}
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://"
              className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>
        </form>

        {/* Live Validation + YAML Export */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="border border-hairline bg-stone-warm/60 p-5">
            {validation.valid ? (
              <p className="font-mono-tabular text-xs font-semibold text-forest">
                {t(strings, "contribute.validation_ok")}
              </p>
            ) : (
              <ul className="space-y-1.5 font-mono-tabular text-xs text-ochre">
                {validation.issues.map((issue, idx) => (
                  <li key={`${issue.code}-${idx}`}>
                    [{issue.code}] {issue.path || "root"}: {issue.message}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-hairline bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-ink bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:border-lapis"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {copied
                    ? t(strings, "contribute.copied")
                    : t(strings, "contribute.copy_yaml")}
                </span>
              </button>

              {issueHref && (
                <a
                  href={issueHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 border border-hairline px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
                >
                  <span>{t(strings, "contribute.open_issue")}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>

            <pre className="max-h-[460px] overflow-auto border border-hairline bg-paper p-3 font-mono-tabular text-xs leading-relaxed text-ink">
              {yamlOutput}
            </pre>
          </div>
        </aside>
      </div>
    </div>
  );
};
