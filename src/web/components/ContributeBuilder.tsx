import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { validateTrendObject } from "../../core/validator";
import { t } from "../i18n";
import type { AppConfig } from "../types";
import {
  buildCandidateTrendObject,
  buildContributionIssueHref,
  countIssuesByStep,
  createEmptySource,
  createEmptyStep,
  serializeTrendYaml,
  type ClaimDraft,
  type ContentDraft,
  type CreatorDraft,
  type WizardStep,
} from "./contribute/contributeDraft";
import { ExportValidationAside } from "./contribute/ExportValidationAside";
import { StepClaimsReview } from "./contribute/StepClaimsReview";
import { StepClipsDag } from "./contribute/StepClipsDag";
import { StepIdentityCreators } from "./contribute/StepIdentityCreators";
import { StepIndicator } from "./contribute/StepIndicator";

interface ContributeBuilderProps {
  lang: string;
  locales: string[];
  config: AppConfig;
  strings: Record<string, string>;
  prefillUrl?: string;
}

export const ContributeBuilder: React.FC<ContributeBuilderProps> = ({
  lang,
  locales,
  config,
  strings,
  prefillUrl,
}) => {
  const orderedLocales = useMemo(() => {
    const rest = locales.filter((code) => code !== config.default_locale);
    return Array.from(new Set([config.default_locale, ...rest]));
  }, [locales, config.default_locale]);

  const [activeStep, setActiveStep] = useState<WizardStep>(1);
  const [trendId, setTrendId] = useState("new-trend-id");
  const [kind, setKind] = useState(config.taxonomy.kinds[0]?.id ?? "");
  const [names, setNames] = useState<Record<string, string>>({});
  const [aliasesRaw, setAliasesRaw] = useState("");
  const [motifsRaw, setMotifsRaw] = useState("");
  const [summaries, setSummaries] = useState<Record<string, string>>({});

  const [creators, setCreators] = useState<CreatorDraft[]>([
    { id: "p1", display: "", ref: "", identity_source: "" },
  ]);
  const [contents, setContents] = useState<ContentDraft[]>(() => [
    createEmptyStep(1, "p1", config, prefillUrl),
  ]);
  const [claims, setClaims] = useState<ClaimDraft[]>([]);
  const [copied, setCopied] = useState(false);

  const candidateObject = useMemo(
    () =>
      buildCandidateTrendObject({
        trendId,
        kind,
        names,
        aliasesRaw,
        motifsRaw,
        summaries,
        creators,
        contents,
        claims,
        defaultLocale: config.default_locale,
      }),
    [
      trendId,
      kind,
      names,
      aliasesRaw,
      motifsRaw,
      summaries,
      creators,
      contents,
      claims,
      config.default_locale,
    ]
  );

  const validation = useMemo(
    () => validateTrendObject(candidateObject, config),
    [candidateObject, config]
  );
  const issueCounts = useMemo(
    () => countIssuesByStep(validation.issues),
    [validation.issues]
  );
  const yamlOutput = useMemo(
    () => serializeTrendYaml(candidateObject),
    [candidateObject]
  );

  const defaultName = (names[config.default_locale] ?? "").trim() || trendId.trim();
  const issueHref = useMemo(
    () =>
      config.repo_url
        ? buildContributionIssueHref(config.repo_url, defaultName, yamlOutput)
        : null,
    [config.repo_url, defaultName, yamlOutput]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(yamlOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const addCreator = () => {
    const existing = new Set(creators.map((c) => c.id));
    let n = creators.length + 1;
    while (existing.has(`p${n}`)) n += 1;
    setCreators((prev) => [
      ...prev,
      { id: `p${n}`, display: "", ref: "", identity_source: "" },
    ]);
  };

  const addStep = () => {
    const existing = new Set(contents.map((c) => c.id));
    let n = contents.length + 1;
    while (existing.has(`c${n}`)) n += 1;
    setContents((prev) => [
      ...prev,
      createEmptyStep(n, creators[0]?.id ?? "p1", config),
    ]);
  };

  const addClaim = () => {
    const existing = new Set(claims.map((c) => c.id));
    let n = claims.length + 1;
    while (existing.has(`k${n}`)) n += 1;
    setClaims((prev) => [
      ...prev,
      {
        id: `k${n}`,
        by: creators[0]?.id ?? "p1",
        text: {},
        certainty: config.taxonomy.certainty_levels[1]?.id ?? "probable",
        contradicted_by: [],
        sources: [createEmptySource(config)],
      },
    ]);
  };

  const stepIds = contents.map((c) => c.id).filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div className="max-w-3xl">
        <p className="font-mono-tabular text-xs font-medium text-lapis-ink">
          t₀ · V{config.schema_version}
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink">
          {t(strings, "contribute.title")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
          {t(strings, "contribute.subtitle")}
        </p>
      </div>

      <div className="mt-8">
        <StepIndicator
          activeStep={activeStep}
          issueCounts={issueCounts}
          strings={strings}
          onSelectStep={setActiveStep}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="min-w-0 space-y-6 lg:col-span-7"
        >
          {activeStep === 1 && (
            <StepIdentityCreators
              lang={lang}
              orderedLocales={orderedLocales}
              config={config}
              strings={strings}
              trendId={trendId}
              kind={kind}
              names={names}
              aliasesRaw={aliasesRaw}
              motifsRaw={motifsRaw}
              summaries={summaries}
              creators={creators}
              onChangeTrendId={setTrendId}
              onChangeKind={setKind}
              onChangeNames={setNames}
              onChangeAliases={setAliasesRaw}
              onChangeMotifs={setMotifsRaw}
              onChangeSummaries={setSummaries}
              onAddCreator={addCreator}
              onUpdateCreator={(idx, patch) =>
                setCreators((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                )
              }
              onRemoveCreator={(idx) =>
                setCreators((prev) =>
                  prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                )
              }
            />
          )}

          {activeStep === 2 && (
            <StepClipsDag
              lang={lang}
              orderedLocales={orderedLocales}
              config={config}
              strings={strings}
              creators={creators}
              contents={contents}
              onAddStep={addStep}
              onUpdateStep={(idx, patch) =>
                setContents((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                )
              }
              onRemoveStep={(idx) =>
                setContents((prev) =>
                  prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                )
              }
            />
          )}

          {activeStep === 3 && (
            <StepClaimsReview
              lang={lang}
              orderedLocales={orderedLocales}
              config={config}
              strings={strings}
              creators={creators}
              claims={claims}
              stepIds={stepIds}
              onAddClaim={addClaim}
              onUpdateClaim={(idx, patch) =>
                setClaims((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                )
              }
              onRemoveClaim={(idx) =>
                setClaims((prev) => prev.filter((_, i) => i !== idx))
              }
            />
          )}

          <div className="flex items-center justify-between gap-3 border-t border-hairline pt-4">
            <button
              type="button"
              disabled={activeStep === 1}
              onClick={() =>
                setActiveStep((s) => (s > 1 ? ((s - 1) as WizardStep) : s))
              }
              className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              <span>{t(strings, "contribute.wizard_prev")}</span>
            </button>

            {activeStep < 3 && (
              <button
                type="button"
                onClick={() =>
                  setActiveStep((s) => (s < 3 ? ((s + 1) as WizardStep) : s))
                }
                className="inline-flex cursor-pointer items-center gap-1.5 bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white"
              >
                <span>{t(strings, "contribute.wizard_next")}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
              </button>
            )}
          </div>
        </form>

        <ExportValidationAside
          strings={strings}
          validation={validation}
          yamlOutput={yamlOutput}
          copied={copied}
          issueHref={issueHref}
          onCopy={() => void handleCopy()}
        />
      </div>
    </div>
  );
};
