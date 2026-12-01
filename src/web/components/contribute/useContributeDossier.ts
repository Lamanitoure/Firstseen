import { useCallback, useEffect, useMemo, useState } from "react";
import { pickOriginalText } from "../../../core/iso";
import { validateDraftSubmission } from "../../../core/validator";
import { TrendSchema, type Trend } from "../../../schema/trend.schema";
import { compileTrendProposal } from "../../../submissions/proposal";
import type {
  ContributionMode,
  PublicServerFeatures,
  SignalRecord,
  SubmissionCreateResult,
} from "../../../submissions/types";
import { t } from "../../i18n";
import type {
  AppConfig,
  ArchiveIndexPayload,
  ExportedTrendPayload,
  RouteState,
} from "../../types";
import {
  runDraftCrossCheckInRelate,
  type DraftCrossCheckReport,
} from "../../utils/relateCrossCheck";
import type { ExistingTrendOption } from "./ContributeModeBar";
import { buildHumanValidationDiagnostics, countIssuesByStep } from "./draftDiagnostics";
import { createEmptySource, createEmptyStep, nextSequentialId, slugifyTrendName } from "./draftFactories";
import { hydrateDraftFromSignal, hydrateDraftFromTrend } from "./draftHydration";
import { collectArchiveMotifs } from "./draftMotifs";
import { buildCandidateTrendObject, serializeTrendYaml } from "./draftSerialization";
import type { ClaimDraft, ContentDraft, CreatorDraft, WizardStep } from "./draftTypes";
import { useUrlChecker } from "./useUrlChecker";

export interface UseContributeDossierInput {
  lang: string;
  locales: string[];
  config: AppConfig;
  indexData?: ArchiveIndexPayload | null;
  strings: Record<string, string>;
  prefillUrl?: string;
  initialMode?: ContributionMode;
  targetTrendId?: string;
  signalId?: string;
  signalPrefill?: SignalRecord;
  onNavigate?: (next: RouteState) => void;
}

export function useContributeDossier({
  lang,
  locales,
  config,
  indexData,
  strings,
  prefillUrl,
  initialMode = "new",
  targetTrendId,
  signalId,
  signalPrefill,
  onNavigate,
}: UseContributeDossierInput) {
  const effectiveTargetTrendId =
    targetTrendId ??
    (signalPrefill?.mode === "earlier_trace"
      ? signalPrefill.targetTrendId
      : undefined);

  const mode: ContributionMode =
    effectiveTargetTrendId &&
    (initialMode === "correction" ||
      initialMode === "earlier_trace" ||
      signalPrefill?.mode === "earlier_trace")
      ? signalPrefill?.mode === "earlier_trace"
        ? "earlier_trace"
        : initialMode
      : "new";

  const isExistingTrend = mode !== "new" && Boolean(effectiveTargetTrendId);
  const activeSignalId = signalId ?? signalPrefill?.id;

  const [activeStep, setActiveStep] = useState<WizardStep>(
    mode === "earlier_trace" ? 2 : 1
  );
  const [showTechnical, setShowTechnical] = useState(false);
  const [manualTrendIdOverride, setManualTrendIdOverride] = useState(false);

  const [trendId, setTrendId] = useState(
    effectiveTargetTrendId ?? "new-trend"
  );
  const [kind, setKind] = useState(config.taxonomy.kinds[0]?.id ?? "");
  const [names, setNames] = useState<Record<string, string>>({});
  const [nameOriginLocale, setNameOriginLocale] = useState(lang);
  const [contributionLocale, setContributionLocale] = useState(lang);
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
  const [hydrateLoading, setHydrateLoading] = useState(
    () => isExistingTrend || Boolean(signalPrefill)
  );
  const [hydrateError, setHydrateError] = useState<string | null>(null);
  const [baseTrend, setBaseTrend] = useState<Trend | null>(null);

  const [copied, setCopied] = useState(false);
  const [contributorNote, setContributorNote] = useState(
    signalPrefill?.note ?? ""
  );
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
  const { scheduleCheck, checkNow, getEntry, collectDoneResults } = urlChecker;

  const existingTrendIds = useMemo(
    () => new Set((indexData?.trends ?? []).map((e) => e.id)),
    [indexData?.trends]
  );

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
    if (!isExistingTrend && !signalPrefill) {
      setBaseTrend(null);
      return;
    }
    let cancelled = false;

    const applyHydrated = (
      hydrated: ReturnType<typeof hydrateDraftFromTrend>,
      note?: string
    ) => {
      setTrendId(hydrated.trendId);
      setKind(hydrated.kind);
      setNames(hydrated.names);
      setNameOriginLocale(hydrated.nameOriginLocale);
      setAliasesRaw(hydrated.aliasesRaw);
      setMotifsRaw(hydrated.motifsRaw);
      setSummaries(hydrated.summaries);
      setCreators(hydrated.creators);
      setContents(hydrated.contents);
      setClaims(hydrated.claims);
      setFocusedStepIndex(hydrated.focusedStepIndex);
      if (note !== undefined) {
        setContributorNote(note);
      }
      setActiveStep(mode === "earlier_trace" ? 2 : 1);
      setCrossCheckEnabled(true);
    };

    if (signalPrefill && (!isExistingTrend || !effectiveTargetTrendId)) {
      const dossier = hydrateDraftFromSignal(
        signalPrefill,
        config,
        null,
        existingTrendIds
      );
      applyHydrated(dossier.draft, dossier.contributorNote);
      setBaseTrend(null);
      setHydrateLoading(false);
      if (signalPrefill.evidenceUrl) {
        scheduleCheck(signalPrefill.evidenceUrl);
      }
      return;
    }

    if (!effectiveTargetTrendId) return;
    setHydrateLoading(true);
    setHydrateError(null);

    fetch(`/data/${encodeURIComponent(effectiveTargetTrendId)}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<ExportedTrendPayload>;
      })
      .then((payload) => {
        if (cancelled) return;
        const parsedBaseTrend = TrendSchema.safeParse(payload);
        setBaseTrend(parsedBaseTrend.success ? parsedBaseTrend.data : null);
        if (signalPrefill) {
          const dossier = hydrateDraftFromSignal(
            signalPrefill,
            config,
            payload,
            existingTrendIds
          );
          applyHydrated(dossier.draft, dossier.contributorNote);
          if (signalPrefill.evidenceUrl) {
            scheduleCheck(signalPrefill.evidenceUrl);
          }
        } else {
          const hydrated = hydrateDraftFromTrend(payload, mode, config);
          applyHydrated(hydrated);
        }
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
  }, [
    isExistingTrend,
    effectiveTargetTrendId,
    mode,
    config,
    strings,
    signalPrefill,
    existingTrendIds,
    scheduleCheck,
  ]);

  // Auto-generate clean kebab-case trend ID when adding a new trend unless manually edited
  useEffect(() => {
    if (isExistingTrend || manualTrendIdOverride) return;
    const primaryName = (names[nameOriginLocale] ?? "").trim();
    const generated = slugifyTrendName(primaryName, existingTrendIds);
    setTrendId(generated);
  }, [
    isExistingTrend,
    manualTrendIdOverride,
    names,
    nameOriginLocale,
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
        pickOriginalText(entry.names, entry.name_origin_locale)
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
        nameOriginLocale,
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
      nameOriginLocale,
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
      scheduleCheck(url);
      if (url.trim().startsWith("https://")) {
        setCrossCheckEnabled(true);
      }
    },
    [scheduleCheck]
  );

  const handleBlurUrlCheck = useCallback(
    (url: string) => {
      void checkNow(url);
    },
    [checkNow]
  );

  const validation = useMemo(
    () => validateDraftSubmission(candidateObject, config),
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
  const operations = useMemo(
    () =>
      validation.trend
        ? compileTrendProposal(baseTrend, validation.trend)
        : [],
    [baseTrend, validation.trend]
  );
  const hasChanges =
    !isExistingTrend || (baseTrend !== null && operations.length > 0);
  const submissionReady =
    validation.valid &&
    Boolean(validation.trend) &&
    !submitting &&
    (!isExistingTrend || baseTrend !== null) &&
    hasChanges;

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

  const changeContributionLocale = useCallback(
    (locale: string) => {
      setContributionLocale(locale);
    },
    []
  );

  const handleApplyCreatorRef = (creatorLocalId: string, ref: string) => {
    setCreators((prev) =>
      prev.map((c) => (c.id === creatorLocalId ? { ...c, ref } : c))
    );
  };

  const handleSubmit = async () => {
    if (!submissionReady || !validation.trend) return;
    setSubmitting(true);
    setSubmitError(null);

    const allUrls = contents.flatMap((step) => [
      step.url,
      ...step.sources.map((s) => s.url),
    ]);
    const urlChecks = collectDoneResults(allUrls);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode,
          proposal: {
            targetTrendId: validation.trend.id,
            operations,
          },
          contributorNote: contributorNote.trim() || undefined,
          sourceSignalId: activeSignalId,
          origin: "human",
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
      onNavigate({ view: "contribute", lang, lane: "dossier", mode: "new" });
    }
  };

  return {
    contributionLocale,
    changeContributionLocale,
    supportedContributionLocales: locales,
    mode,
    effectiveTargetTrendId,
    isExistingTrend,
    activeSignalId,
    activeStep,
    setActiveStep,
    showTechnical,
    setShowTechnical,
    setManualTrendIdOverride,
    trendId,
    setTrendId,
    kind,
    setKind,
    names,
    setNames,
    nameOriginLocale,
    setNameOriginLocale,
    aliasesRaw,
    setAliasesRaw,
    motifsRaw,
    setMotifsRaw,
    summaries,
    setSummaries,
    creators,
    setCreators,
    contents,
    setContents,
    claims,
    setClaims,
    focusedStepIndex,
    setFocusedStepIndex,
    hydrateLoading,
    hydrateError,
    copied,
    contributorNote,
    setContributorNote,
    honeypot,
    setHoneypot,
    turnstileToken,
    setTurnstileToken,
    features,
    submitting,
    submitError,
    submittedResult,
    crossCheckEnabled,
    setCrossCheckEnabled,
    crossCheckLoading,
    crossCheckError,
    crossCheckReport,
    publicTrendCount,
    trendTitleById,
    existingTrendOptions,
    archiveMotifs,
    stepLabels,
    validation,
    humanDiagnostics,
    issueCounts,
    yamlOutput,
    hasChanges,
    submissionReady,
    getUrlEntry: getEntry,
    handleScheduleUrlCheck,
    handleBlurUrlCheck,
    executeCrossCheck,
    handleCopy,
    addCreator,
    addStep,
    addClaim,
    handleApplyCreatorRef,
    handleSubmit,
    handleResetAfterSubmit,
  };
}
