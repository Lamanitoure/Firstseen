import React, { useMemo, useState } from "react";
import { dump as dumpYaml } from "js-yaml";
import { Check, Copy, ExternalLink } from "lucide-react";
import { validateTrendObject } from "../../core/validator";
import { t } from "../i18n";
import type { AppConfig } from "../types";

interface ContributeBuilderProps {
  config: AppConfig;
  strings: Record<string, string>;
}

export const ContributeBuilder: React.FC<ContributeBuilderProps> = ({
  config,
  strings,
}) => {
  const [trendId, setTrendId] = useState("new-trend-id");
  const [kind, setKind] = useState(config.taxonomy.kinds[0]?.id ?? "dance");
  const [nameEn, setNameEn] = useState("");
  const [nameFr, setNameFr] = useState("");
  const [aliasesRaw, setAliasesRaw] = useState("");
  const [summaryEn, setSummaryEn] = useState("");
  const [creatorDisplay, setCreatorDisplay] = useState("");
  const [stepTitle, setStepTitle] = useState("");
  const [platform, setPlatform] = useState(config.platforms[0]?.id ?? "tiktok");
  const [account, setAccount] = useState("@");
  const [published, setPublished] = useState("2025-01-15");
  const [country, setCountry] = useState("CI");
  const [url, setUrl] = useState("https://");
  const [availability, setAvailability] = useState(
    config.taxonomy.availability_statuses[0]?.id ?? "available"
  );
  const [archiveUrl, setArchiveUrl] = useState("");
  const [sourceUrl, setSourceUrl] = useState("https://");
  const [certainty, setCertainty] = useState(
    config.taxonomy.certainty_levels[0]?.id ?? "documented"
  );
  const [copied, setCopied] = useState(false);

  const candidateObject = useMemo(() => {
    const names: Record<string, string> = { en: nameEn.trim() };
    if (nameFr.trim()) names.fr = nameFr.trim();

    const aliases = aliasesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const content: Record<string, unknown> = {
      id: "c1",
      title: { en: stepTitle.trim() },
      platform,
      account: account.trim(),
      creator: "p1",
      published: published.trim(),
      date_precision: "day",
      country: country.trim() ? country.trim().toUpperCase() : null,
      country_meaning: country.trim() ? "documented_in" : null,
      url: url.trim(),
      availability,
      derives_from: [],
      certainty,
      sources: [
        {
          url: sourceUrl.trim(),
          kind: "press",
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
      names,
      aliases,
      motifs: [],
      summary: { en: summaryEn.trim() },
      creators: [{ id: "p1", display: creatorDisplay.trim() }],
      contents: [content],
      claims: [],
    };
  }, [
    trendId,
    kind,
    nameEn,
    nameFr,
    aliasesRaw,
    summaryEn,
    creatorDisplay,
    stepTitle,
    platform,
    account,
    published,
    country,
    url,
    availability,
    archiveUrl,
    sourceUrl,
    certainty,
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
    const title = encodeURIComponent(
      `[Trend] ${nameEn.trim() || trendId.trim()}`
    );
    const body = encodeURIComponent(
      `\`\`\`yaml\n${yamlOutput}\`\`\`\n\nSubmitted via First Seen Contribution Builder.`
    );
    return `https://github.com/Lamanitoure/Firstseen/issues/new?title=${title}&body=${body}`;
  }, [nameEn, trendId, yamlOutput]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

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

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.name_en")}
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Coupé-Décalé Step"
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.name_fr")}
              <input
                type="text"
                value={nameFr}
                onChange={(e) => setNameFr(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          </div>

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
            {t(strings, "contribute.summary_en")}
            <textarea
              rows={2}
              value={summaryEn}
              onChange={(e) => setSummaryEn(e.target.value)}
              className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>

          <div className="grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.creator_name")}
              <input
                type="text"
                value={creatorDisplay}
                onChange={(e) => setCreatorDisplay(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.step_title")}
              <input
                type="text"
                value={stepTitle}
                onChange={(e) => setStepTitle(e.target.value)}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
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
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.archive_url")}
              <input
                type="url"
                value={archiveUrl}
                onChange={(e) => setArchiveUrl(e.target.value)}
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

              <a
                href={issueHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border border-hairline px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
              >
                <span>{t(strings, "contribute.open_issue")}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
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
