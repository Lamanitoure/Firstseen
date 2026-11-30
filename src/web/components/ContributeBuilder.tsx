import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { pickLocalizedText } from "../../core/iso";
import { validateTrendObject } from "../../core/validator";
import { t } from "../i18n";
import type { AppConfig, ArchiveIndexPayload, RouteState } from "../types";
import {
  runDraftCrossCheckInRelate,
  type DraftCrossCheckReport,
} from "../utils/relateCrossCheck";
import { CrossCheckPanel } from "./contribute/CrossCheckPanel";
import {
  buildCandidateTrendObject,
  buildContributionIssueHref,
  collectArchiveMotifs,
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
  indexData?: ArchiveIndexPayload | null;
  strings: Record<string, string>;
  prefillUrl?: string;
  onNavigate?: (next: RouteState) => void;
}

export const ContributeBuilder: React.FC<ContributeBuilderProps> = ({
  lang,
  locales,
  config,
  indexData,
  strings,
  prefillUrl,
  onNavigate,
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

  const [crossCheckEnabled, setCrossCheckEnabled] = useState(false);
  const [crossCheckLoading, setCrossCheckLoading] = useState(false);
  const [crossCheckError, setCrossCheckError] = useState<string | null>(null);
  const [crossCheckReport, setCrossCheckReport] =
    useState<DraftCrossCheckReport | null>(null);

  const fixtureTrendIds = useMemo(
    () =>
      new Set(
        (indexData?.trends ?? []).filter((e) => e.fixture).map((e) => e.id)
      ),
    [indexData?.trends]
  );

  const publicTrendCount = useMemo(
    () =>
      (indexData?.trends ?? []).filter((e) => !e.fixture).length,
    [indexData?.trends]
  );

  const trendTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of indexData?.trends ?? []) {
      if (entry.fixture) continue;
      map.set(
        entry.id,
        pickLocalizedText(entry.names, lang, config.default_locale)
      );
    }
    return map;
  }, [indexData?.trends, lang, config.default_locale]);

  const archiveMotifs = useMemo(
    () => collectArchiveMotifs(indexData?.trends ?? []),
    [indexData?.trends]
  );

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

  const crossCheckDraft = useMemo(
    () => ({
      trendId,
      motifs: motifsRaw
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean),
      creators: creators.map((c) => ({
        id: c.id,
        display: c.display,
        ...(c.ref.trim() ? { ref: c.ref.trim() } : {}),
      })),
      contents: contents.map((c) => ({
        id: c.id,
        platform: c.platform,
        account: c.account,
        published: c.published,
        url: c.url,
      })),
    }),
    [trendId, motifsRaw, creators, contents]
  );

  const executeCrossCheck = useCallback(async () => {
    setCrossCheckLoading(true);
    setCrossCheckError(null);
    try {
      const report = await runDraftCrossCheckInRelate(
        crossCheckDraft,
        config.platforms,
        fixtureTrendIds
      );
      setCrossCheckReport(report);
    } catch (err) {
      setCrossCheckError(
        err instanceof Error ? err.message : "Relate cross-check failed"
      );
    } finally {
      setCrossCheckLoading(false);
    }
  }, [crossCheckDraft, config.platforms, fixtureTrendIds]);

  useEffect(() => {
    if (!crossCheckEnabled) return;
    const timer = window.setTimeout(() => {
      void executeCrossCheck();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [crossCheckEnabled, executeCrossCheck]);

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

  const handleApplyCreatorRef = (creatorLocalId: string, ref: string) => {
    setCreators((prev) =>
      prev.map((c) => (c.id === creatorLocalId ? { ...c, ref } : c))
    );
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
              archiveMotifs={archiveMotifs}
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
          topSlot={
            <CrossCheckPanel
              lang={lang}
              strings={strings}
              enabled={crossCheckEnabled}
              loading={crossCheckLoading}
              error={crossCheckError}
              report={crossCheckReport}
              trendCount={publicTrendCount}
              trendTitleById={trendTitleById}
              onEnableAndRun={() => {
                setCrossCheckEnabled(true);
                void executeCrossCheck();
              }}
              onRefresh={() => void executeCrossCheck()}
              onApplyCreatorRef={handleApplyCreatorRef}
              onNavigate={(next) => onNavigate?.(next)}
            />
          }
        />
      </div>
    </div>
  );
};
