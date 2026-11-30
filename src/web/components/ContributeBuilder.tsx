import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { pickLocalizedText } from "../../core/iso";
import { validateTrendObject } from "../../core/validator";
import type {
  ContributionMode,
  PublicServerFeatures,
  SubmissionCreateResult,
} from "../../submissions/types";
import { t } from "../i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  ExportedTrendPayload,
  RouteState,
} from "../types";
import {
  runDraftCrossCheckInRelate,
  type DraftCrossCheckReport,
} from "../utils/relateCrossCheck";
import {
  ContributeModeBar,
  type ExistingTrendOption,
} from "./contribute/ContributeModeBar";
import { CrossCheckPanel } from "./contribute/CrossCheckPanel";
import {
  buildCandidateTrendObject,
  buildContributionIssueHref,
  buildHumanValidationDiagnostics,
  collectArchiveMotifs,
  countIssuesByStep,
  createEmptySource,
  createEmptyStep,
  hydrateDraftFromTrend,
  nextSequentialId,
  serializeTrendYaml,
  slugifyTrendName,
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
import { SubmissionConfirmation } from "./contribute/SubmissionConfirmation";
import { SubmissionPanel } from "./contribute/SubmissionPanel";
import { useUrlChecker } from "./contribute/useUrlChecker";

interface ContributeBuilderProps {
  lang: string;
  locales: string[];
  config: AppConfig;
  indexData?: ArchiveIndexPayload | null;
  strings: Record<string, string>;
  prefillUrl?: string;
  initialMode?: ContributionMode;
  targetTrendId?: string;
  onNavigate?: (next: RouteState) => void;
}

export const ContributeBuilder: React.FC<ContributeBuilderProps> = ({
  lang,
  locales,
  config,
  indexData,
  strings,
  prefillUrl,
  initialMode = "new",
  targetTrendId,
  onNavigate,
}) => {
  const orderedLocales = useMemo(() => {
    const rest = locales.filter((code) => code !== config.default_locale);
    return Array.from(new Set([config.default_locale, ...rest]));
  }, [locales, config.default_locale]);

  const mode: ContributionMode =
    targetTrendId && (initialMode === "correction" || initialMode === "earlier_trace")
      ? initialMode
      : "new";
  const isExistingTrend = mode !== "new" && Boolean(targetTrendId);

  const [activeStep, setActiveStep] = useState<WizardStep>(
    mode === "earlier_trace" ? 2 : 1
  );
  const [showTechnical, setShowTechnical] = useState(false);
  const [manualTrendIdOverride, setManualTrendIdOverride] = useState(false);

  const [trendId, setTrendId] = useState(targetTrendId ?? "new-trend");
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
  const [focusedStepIndex, setFocusedStepIndex] = useState<number | null>(null);
  const [hydrateLoading, setHydrateLoading] = useState(false);
  const [hydrateError, setHydrateError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [contributorNote, setContributorNote] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [features, setFeatures] = useState<PublicServerFeatures>({
    turnstileSiteKey: null,
    githubConfigured: false,
    submissionMode: "local",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] =
    useState<SubmissionCreateResult | null>(null);

  const [crossCheckEnabled, setCrossCheckEnabled] = useState(false);
  const [crossCheckLoading, setCrossCheckLoading] = useState(false);
  const [crossCheckError, setCrossCheckError] = useState<string | null>(null);
  const [crossCheckReport, setCrossCheckReport] =
    useState<DraftCrossCheckReport | null>(null);

  const urlChecker = useUrlChecker();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/features")
      .then((r) => (r.ok ? (r.json() as Promise<PublicServerFeatures>) : null))
      .then((data) => {
        if (!cancelled && data) setFeatures(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isExistingTrend || !targetTrendId) return;
    let cancelled = false;
    setHydrateLoading(true);
    setHydrateError(null);

    fetch(`/data/${encodeURIComponent(targetTrendId)}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<ExportedTrendPayload>;
      })
      .then((payload) => {
        if (cancelled) return;
        const hydrated = hydrateDraftFromTrend(payload, mode, config);
        setTrendId(hydrated.trendId);
        setKind(hydrated.kind);
        setNames(hydrated.names);
        setAliasesRaw(hydrated.aliasesRaw);
        setMotifsRaw(hydrated.motifsRaw);
        setSummaries(hydrated.summaries);
        setCreators(hydrated.creators);
        setContents(hydrated.contents);
        setClaims(hydrated.claims);
        setFocusedStepIndex(hydrated.focusedStepIndex);
        setActiveStep(mode === "earlier_trace" ? 2 : 1);
        setCrossCheckEnabled(true);
      })
      .catch(() => {
        if (!cancelled) {
          setHydrateError(t(strings, "contribute.prefill_failed"));
        }
      })
      .finally(() => {
        if (!cancelled) setHydrateLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isExistingTrend, targetTrendId, mode, config, strings]);

  const existingTrendIds = useMemo(
    () => new Set((indexData?.trends ?? []).map((e) => e.id)),
    [indexData?.trends]
  );

  // Auto-generate clean kebab-case trend ID when adding a new trend unless manually edited
  useEffect(() => {
    if (isExistingTrend || manualTrendIdOverride) return;
    const primaryName =
      (names[config.default_locale] ?? "").trim() ||
      (names[lang] ?? "").trim();
    const generated = slugifyTrendName(primaryName, existingTrendIds);
    setTrendId(generated);
  }, [
    isExistingTrend,
    manualTrendIdOverride,
    names,
    config.default_locale,
    lang,
    existingTrendIds,
  ]);

  const fixtureTrendIds = useMemo(
    () =>
      new Set(
        (indexData?.trends ?? []).filter((e) => e.fixture).map((e) => e.id)
      ),
    [indexData?.trends]
  );

  const publicTrendCount = useMemo(
    () => (indexData?.trends ?? []).filter((e) => !e.fixture).length,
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

  const existingTrendOptions = useMemo<ExistingTrendOption[]>(() => {
    return Array.from(trendTitleById.entries())
      .map(([id, title]) => ({ id, title }))
      .sort((a, b) => a.title.localeCompare(b.title, lang));
  }, [trendTitleById, lang]);

  const archiveMotifs = useMemo(
    () => collectArchiveMotifs(indexData?.trends ?? []),
    [indexData?.trends]
  );

  const stepLabels = useMemo(() => {
    const map = new Map<string, string>();
    contents.forEach((step, idx) => {
      const title =
        (step.title[lang] ?? step.title[config.default_locale] ?? "").trim();
      const label = title
        ? `${t(strings, "contribute.human_step_prefix")} ${idx + 1} · ${title}`
        : `${t(strings, "contribute.human_step_prefix")} ${idx + 1}`;
      map.set(step.id, showTechnical ? `${label} (${step.id})` : label);
    });
    return map;
  }, [contents, lang, config.default_locale, strings, showTechnical]);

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

  const handleScheduleUrlCheck = useCallback(
    (url: string) => {
      urlChecker.scheduleCheck(url);
      if (url.trim().startsWith("https://")) {
        setCrossCheckEnabled(true);
      }
    },
    [urlChecker]
  );

  const validation = useMemo(
    () => validateTrendObject(candidateObject, config),
    [candidateObject, config]
  );
  const humanDiagnostics = useMemo(
    () => buildHumanValidationDiagnostics(validation.issues, config, strings),
    [validation.issues, config, strings]
  );
  const issueCounts = useMemo(
    () => countIssuesByStep(validation.issues),
    [validation.issues]
  );
  const yamlOutput = useMemo(
    () => serializeTrendYaml(candidateObject),
    [candidateObject]
  );

  const defaultName =
    (names[config.default_locale] ?? "").trim() || trendId.trim();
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
    const newId = nextSequentialId(
      "p",
      creators.map((c) => c.id)
    );
    setCreators((prev) => [
      ...prev,
      { id: newId, display: "", ref: "", identity_source: "" },
    ]);
  };

  const addStep = () => {
    const newId = nextSequentialId(
      "c",
      contents.map((c) => c.id)
    );
    const num = Number.parseInt(newId.slice(1), 10) || contents.length + 1;
    setContents((prev) => [
      ...prev,
      {
        ...createEmptyStep(num, creators[0]?.id ?? "p1", config),
        id: newId,
      },
    ]);
  };

  const addClaim = () => {
    const newId = nextSequentialId(
      "k",
      claims.map((c) => c.id)
    );
    setClaims((prev) => [
      ...prev,
      {
        id: newId,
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

  const handleSubmit = async () => {
    if (!validation.valid || submitting) return;
    setSubmitting(true);
    setSubmitError(null);

    const allUrls = contents.flatMap((step) => [
      step.url,
      ...step.sources.map((s) => s.url),
    ]);
    const urlChecks = urlChecker.collectDoneResults(allUrls);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode,
          targetTrendId: isExistingTrend ? targetTrendId : undefined,
          candidate: candidateObject,
          contributorNote: contributorNote.trim() || undefined,
          website: honeypot,
          turnstileToken: turnstileToken || undefined,
          urlChecks,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        trackingId?: string;
      } & Partial<SubmissionCreateResult>;

      if (!res.ok || !payload.trackingId) {
        setSubmitError(payload.error || t(strings, "contribute.submit_error"));
        return;
      }

      setSubmittedResult(payload as SubmissionCreateResult);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError(t(strings, "contribute.submit_error"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAfterSubmit = () => {
    setSubmittedResult(null);
    setContributorNote("");
    setSubmitError(null);
    setTurnstileToken("");
    if (onNavigate) {
      onNavigate({ view: "contribute", lang, mode: "new" });
    }
  };

  if (submittedResult) {
    return (
      <SubmissionConfirmation
        lang={lang}
        strings={strings}
        result={submittedResult}
        onReset={handleResetAfterSubmit}
        onNavigate={(next) => onNavigate?.(next)}
      />
    );
  }

  const stepIds = contents.map((c) => c.id).filter(Boolean);
  const headingTitle =
    mode === "earlier_trace"
      ? t(strings, "contribute.title_earlier_trace")
      : mode === "correction"
        ? t(strings, "contribute.title_correction")
        : t(strings, "contribute.title");

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div className="max-w-3xl">
        <p className="font-mono-tabular text-xs font-medium text-lapis-ink">
          t₀ ·{" "}
          {mode === "earlier_trace"
            ? t(strings, "contribute.mode_kicker_earlier")
            : mode === "correction"
              ? t(strings, "contribute.mode_kicker_correction")
              : t(strings, "contribute.mode_kicker_new")}
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink">
          {headingTitle}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
          {t(strings, "contribute.human_subtitle")}
        </p>

        {isExistingTrend && targetTrendId && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-hairline bg-surface px-4 py-3 text-xs">
            <span className="text-ink">
              {t(strings, "contribute.prefill_banner")}{" "}
              <strong className="font-semibold">
                {trendTitleById.get(targetTrendId) ?? targetTrendId}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate?.({ view: "trend", lang, trendId: targetTrendId })}
              className="cursor-pointer font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
            >
              {t(strings, "contribute.back_to_dossier")}
            </button>
          </div>
        )}
      </div>

      {hydrateLoading && (
        <p className="mt-6 text-sm text-ink-muted">{t(strings, "app.loading")}</p>
      )}

      {hydrateError && (
        <p className="mt-6 border border-ochre-ink/40 bg-surface p-4 text-sm text-ochre-ink">
          {hydrateError}
        </p>
      )}

      <ContributeModeBar
        mode={mode}
        targetTrendId={targetTrendId}
        options={existingTrendOptions}
        strings={strings}
        onSelectMode={(nextMode) => {
          if (nextMode === "new") {
            onNavigate?.({ view: "contribute", lang, mode: "new" });
            return;
          }
          const chosenId = targetTrendId ?? existingTrendOptions[0]?.id;
          if (chosenId) {
            onNavigate?.({
              view: "contribute",
              lang,
              mode: nextMode,
              trendId: chosenId,
            });
          }
        }}
        onSelectTrend={(nextTrendId) => {
          onNavigate?.({
            view: "contribute",
            lang,
            mode: mode === "new" ? "correction" : mode,
            trendId: nextTrendId,
          });
        }}
      />

      <div className="mt-6">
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
              showTechnical={showTechnical}
              isExistingTrend={isExistingTrend}
              trendId={trendId}
              kind={kind}
              names={names}
              aliasesRaw={aliasesRaw}
              motifsRaw={motifsRaw}
              summaries={summaries}
              creators={creators}
              onChangeTrendId={(next) => {
                setManualTrendIdOverride(true);
                setTrendId(next);
              }}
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
              showTechnical={showTechnical}
              focusedStepIndex={focusedStepIndex}
              getUrlEntry={urlChecker.getEntry}
              onScheduleUrlCheck={handleScheduleUrlCheck}
              onBlurUrlCheck={(url) => void urlChecker.checkNow(url)}
              onAddStep={addStep}
              onUpdateStep={(idx, patch) =>
                setContents((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                )
              }
              onRemoveStep={(idx) => {
                setFocusedStepIndex(null);
                setContents((prev) =>
                  prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                );
              }}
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
              stepLabels={stepLabels}
              showTechnical={showTechnical}
              getUrlEntry={urlChecker.getEntry}
              onScheduleUrlCheck={handleScheduleUrlCheck}
              onBlurUrlCheck={(url) => void urlChecker.checkNow(url)}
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
          showTechnical={showTechnical}
          onToggleTechnical={() => setShowTechnical((v) => !v)}
          onCopy={() => void handleCopy()}
          submissionSlot={
            <SubmissionPanel
              mode={mode}
              strings={strings}
              diagnostics={humanDiagnostics}
              isValid={validation.valid}
              contributorNote={contributorNote}
              honeypot={honeypot}
              turnstileSiteKey={features.turnstileSiteKey}
              turnstileToken={turnstileToken}
              submitting={submitting}
              submitError={submitError}
              onChangeContributorNote={setContributorNote}
              onChangeHoneypot={setHoneypot}
              onChangeTurnstileToken={setTurnstileToken}
              onSelectStep={setActiveStep}
              onSubmit={() => void handleSubmit()}
            />
          }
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
