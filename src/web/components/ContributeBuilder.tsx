import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type {
  ContributeLane,
  ContributionMode,
  SignalRecord,
} from "../../submissions/types";
import { t } from "../i18n";
import type { AppConfig, ArchiveIndexPayload, RouteState } from "../types";
import { ContributeLaneSwitch } from "./contribute/ContributeLaneSwitch";
import { ContributeModeBar } from "./contribute/ContributeModeBar";
import { CrossCheckPanel } from "./contribute/CrossCheckPanel";
import type { WizardStep } from "./contribute/draftTypes";
import { resolveContributeLane } from "./contribute/draftWorkflow";
import { ExportValidationAside } from "./contribute/ExportValidationAside";
import { SignalExpressForm } from "./contribute/SignalExpressForm";
import { StepClaimsReview } from "./contribute/StepClaimsReview";
import { StepClipsDag } from "./contribute/StepClipsDag";
import { StepIdentityCreators } from "./contribute/StepIdentityCreators";
import { StepIndicator } from "./contribute/StepIndicator";
import { SubmissionConfirmation } from "./contribute/SubmissionConfirmation";
import { SubmissionPanel } from "./contribute/SubmissionPanel";
import { useContributeDossier } from "./contribute/useContributeDossier";

interface ContributeBuilderProps {
  lang: string;
  locales: string[];
  config: AppConfig;
  indexData?: ArchiveIndexPayload | null;
  strings: Record<string, string>;
  initialLane?: ContributeLane;
  prefillUrl?: string;
  initialMode?: ContributionMode;
  targetTrendId?: string;
  signalId?: string;
  signalPrefill?: SignalRecord;
  onNavigate?: (next: RouteState) => void;
}

export const ContributeBuilder: React.FC<ContributeBuilderProps> = ({
  lang,
  locales,
  config,
  indexData,
  strings,
  initialLane,
  prefillUrl,
  initialMode = "new",
  targetTrendId,
  signalId,
  signalPrefill,
  onNavigate,
}) => {
  const [lane, setLane] = useState<ContributeLane>(() =>
    resolveContributeLane({
      initialLane,
      mode: initialMode,
      targetTrendId,
      signalId,
      signalPrefill,
    })
  );

  const dossier = useContributeDossier({
    lang,
    locales,
    config,
    indexData,
    strings,
    prefillUrl,
    initialMode,
    targetTrendId,
    signalId,
    signalPrefill,
    onNavigate,
  });

  useEffect(() => {
    if (!dossier.isExistingTrend || !dossier.hasChanges) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dossier.hasChanges, dossier.isExistingTrend]);

  if (dossier.submittedResult) {
    return (
      <SubmissionConfirmation
        lang={lang}
        strings={strings}
        result={dossier.submittedResult}
        onReset={dossier.handleResetAfterSubmit}
        onNavigate={(next) => onNavigate?.(next)}
      />
    );
  }

  const stepIds = dossier.contents.map((c) => c.id).filter(Boolean);
  const isFocusedWorkflow =
    dossier.isExistingTrend || Boolean(dossier.activeSignalId);
  const showReviewPanel = dossier.activeStep === 3;
  const headingTitle =
    lane === "express"
      ? t(strings, "signal.lane_title")
      : dossier.mode === "earlier_trace"
        ? t(strings, "contribute.title_earlier_trace")
        : dossier.mode === "correction"
          ? t(strings, "contribute.title_correction")
          : t(strings, "contribute.title");

  const returnToDossier = () => {
    if (
      dossier.hasChanges &&
      !window.confirm(t(strings, "contribute.unsaved_changes"))
    ) {
      return;
    }
    if (dossier.effectiveTargetTrendId) {
      onNavigate?.({
        view: "trend",
        lang,
        trendId: dossier.effectiveTargetTrendId,
      });
    }
  };

  return (
    <div className="fs-container py-12 sm:py-[4.5rem]">
      <div className="max-w-3xl">
        <h1 className="font-display text-5xl font-semibold leading-[0.98] tracking-tight text-ink sm:text-6xl">
          {headingTitle}
        </h1>

        {lane === "dossier" && !isFocusedWorkflow && (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-muted">
            {t(strings, "contribute.human_subtitle")}
          </p>
        )}

        {dossier.activeSignalId && lane === "dossier" && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-s-2 border-lapis ps-3 text-xs">
            <span className="text-ink">
              {t(strings, "contribute.signal_prefill_banner")}{" "}
              <strong className="font-mono-tabular font-semibold text-lapis-ink">
                {dossier.activeSignalId}
              </strong>
            </span>
          </div>
        )}

        {dossier.isExistingTrend &&
          dossier.effectiveTargetTrendId &&
          lane === "dossier" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4 text-xs">
              <span className="text-ink">
                {t(strings, "contribute.prefill_banner")}{" "}
                <strong className="font-semibold">
                  {dossier.trendTitleById.get(dossier.effectiveTargetTrendId) ??
                    dossier.effectiveTargetTrendId}
                </strong>
              </span>
              <button
                type="button"
                onClick={returnToDossier}
                className="cursor-pointer font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
              >
                {t(strings, "contribute.back_to_dossier")}
              </button>
            </div>
          )}
      </div>

      {!isFocusedWorkflow && (
        <div className="max-w-3xl">
          <ContributeLaneSwitch
            lane={lane}
            strings={strings}
            onSelectLane={setLane}
          />
        </div>
      )}

      {lane === "express" ? (
        <SignalExpressForm
          lang={lang}
          strings={strings}
          features={dossier.features}
          existingTrendOptions={dossier.existingTrendOptions}
          trendTitleById={dossier.trendTitleById}
          prefillUrl={prefillUrl}
          targetTrendId={targetTrendId}
          onSwitchToDossier={() => setLane("dossier")}
          onNavigate={(next) => onNavigate?.(next)}
        />
      ) : (
        <>
          {dossier.hydrateLoading && (
            <p className="mt-6 text-sm text-ink-muted">
              {t(strings, "app.loading")}
            </p>
          )}

          {dossier.hydrateError && (
            <p className="fs-surface mt-6 border-ochre-ink/40 p-4 text-sm text-ochre-ink">
              {dossier.hydrateError}
            </p>
          )}

          {!dossier.hydrateLoading && !dossier.hydrateError && (
            <>
              {!isFocusedWorkflow && (
                <ContributeModeBar
                  mode={dossier.mode}
                  targetTrendId={dossier.effectiveTargetTrendId}
                  options={dossier.existingTrendOptions}
                  strings={strings}
                  onSelectMode={(nextMode) => {
                    if (nextMode === "new") {
                      onNavigate?.({
                        view: "contribute",
                        lang,
                        lane: "dossier",
                        mode: "new",
                      });
                      return;
                    }
                    if (dossier.effectiveTargetTrendId) {
                      onNavigate?.({
                        view: "contribute",
                        lang,
                        lane: "dossier",
                        mode: nextMode,
                        trendId: dossier.effectiveTargetTrendId,
                      });
                    }
                  }}
                  onSelectExistingMode={(nextMode, nextTrendId) => {
                    onNavigate?.({
                      view: "contribute",
                      lang,
                      lane: "dossier",
                      mode: nextMode,
                      trendId: nextTrendId,
                    });
                  }}
                  onSelectTrend={(nextTrendId) => {
                    onNavigate?.({
                      view: "contribute",
                      lang,
                      lane: "dossier",
                      mode: dossier.mode === "new" ? "correction" : dossier.mode,
                      trendId: nextTrendId,
                    });
                  }}
              />
              )}

              <div className="mt-6">
                <StepIndicator
                  activeStep={dossier.activeStep}
                  issueCounts={dossier.issueCounts}
                  strings={strings}
                  onSelectStep={dossier.setActiveStep}
                />
              </div>

              <div
                className={
                  showReviewPanel
                    ? "mt-8 grid gap-8 lg:grid-cols-12"
                    : "mt-8 max-w-4xl"
                }
              >
            <form
              onSubmit={(e) => e.preventDefault()}
              className={`min-w-0 space-y-6 ${
                showReviewPanel ? "lg:col-span-7" : ""
              }`}
            >
              {dossier.activeStep === 1 && (
                <StepIdentityCreators
                  lang={lang}
                  contributionLocale={dossier.contributionLocale}
                  supportedContributionLocales={dossier.supportedContributionLocales}
                  config={config}
                  strings={strings}
                  archiveMotifs={dossier.archiveMotifs}
                  showTechnical={dossier.showTechnical}
                  isExistingTrend={dossier.isExistingTrend}
                  trendId={dossier.trendId}
                  kind={dossier.kind}
                  names={dossier.names}
                  nameOriginLocale={dossier.nameOriginLocale}
                  aliasesRaw={dossier.aliasesRaw}
                  motifsRaw={dossier.motifsRaw}
                  summaries={dossier.summaries}
                  creators={dossier.creators}
                  onChangeTrendId={(next) => {
                    dossier.setManualTrendIdOverride(true);
                    dossier.setTrendId(next);
                  }}
                  onChangeContributionLocale={dossier.changeContributionLocale}
                  onChangeKind={dossier.setKind}
                  onChangeNames={dossier.setNames}
                  onChangeNameOriginLocale={dossier.setNameOriginLocale}
                  onChangeAliases={dossier.setAliasesRaw}
                  onChangeMotifs={dossier.setMotifsRaw}
                  onChangeSummaries={dossier.setSummaries}
                  onAddCreator={dossier.addCreator}
                  onUpdateCreator={(idx, patch) =>
                    dossier.setCreators((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, ...patch } : item
                      )
                    )
                  }
                  onRemoveCreator={(idx) =>
                    dossier.setCreators((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                    )
                  }
                />
              )}

              {dossier.activeStep === 2 && (
                <StepClipsDag
                  lang={lang}
                  contributionLocale={dossier.contributionLocale}
                  config={config}
                  strings={strings}
                  creators={dossier.creators}
                  contents={dossier.contents}
                  showTechnical={dossier.showTechnical}
                  focusedStepIndex={dossier.focusedStepIndex}
                  getUrlEntry={dossier.getUrlEntry}
                  onScheduleUrlCheck={dossier.handleScheduleUrlCheck}
                  onBlurUrlCheck={dossier.handleBlurUrlCheck}
                  onAddStep={dossier.addStep}
                  onUpdateStep={(idx, patch) =>
                    dossier.setContents((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, ...patch } : item
                      )
                    )
                  }
                  onRemoveStep={(idx) => {
                    dossier.setFocusedStepIndex(null);
                    dossier.setContents((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                    );
                  }}
                />
              )}

              {dossier.activeStep === 3 && (
                <StepClaimsReview
                  contributionLocale={dossier.contributionLocale}
                  config={config}
                  strings={strings}
                  creators={dossier.creators}
                  claims={dossier.claims}
                  stepIds={stepIds}
                  stepLabels={dossier.stepLabels}
                  showTechnical={dossier.showTechnical}
                  getUrlEntry={dossier.getUrlEntry}
                  onScheduleUrlCheck={dossier.handleScheduleUrlCheck}
                  onBlurUrlCheck={dossier.handleBlurUrlCheck}
                  onAddClaim={dossier.addClaim}
                  onUpdateClaim={(idx, patch) =>
                    dossier.setClaims((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, ...patch } : item
                      )
                    )
                  }
                  onRemoveClaim={(idx) =>
                    dossier.setClaims((prev) =>
                      prev.filter((_, i) => i !== idx)
                    )
                  }
                />
              )}

              <div className="flex items-center justify-between gap-3 border-t border-hairline pt-4">
                <button
                  type="button"
                  disabled={dossier.activeStep === 1}
                  onClick={() =>
                    dossier.setActiveStep((s) =>
                      s > 1 ? ((s - 1) as WizardStep) : s
                    )
                  }
                  className="fs-button-secondary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft
                    className="h-3.5 w-3.5 rtl:rotate-180"
                    aria-hidden="true"
                  />
                  <span>{t(strings, "contribute.wizard_prev")}</span>
                </button>

                {dossier.activeStep < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      dossier.setActiveStep((s) =>
                        s < 3 ? ((s + 1) as WizardStep) : s
                      )
                    }
                    className="fs-button-primary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs"
                  >
                    <span>{t(strings, "contribute.wizard_next")}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            </form>

            {showReviewPanel && (
              <ExportValidationAside
                strings={strings}
                validation={dossier.validation}
                yamlOutput={dossier.yamlOutput}
                copied={dossier.copied}
                showTechnical={dossier.showTechnical}
                onToggleTechnical={() => dossier.setShowTechnical((v) => !v)}
                onCopy={() => void dossier.handleCopy()}
                submissionSlot={
                  <SubmissionPanel
                    mode={dossier.mode}
                    strings={strings}
                    diagnostics={dossier.humanDiagnostics}
                    isValid={dossier.validation.valid}
                    hasChanges={dossier.hasChanges}
                    submissionReady={dossier.submissionReady}
                    sourceSignalId={dossier.activeSignalId}
                    contributorNote={dossier.contributorNote}
                    honeypot={dossier.honeypot}
                    turnstileSiteKey={dossier.features.turnstileSiteKey}
                    turnstileToken={dossier.turnstileToken}
                    submitting={dossier.submitting}
                    submitError={dossier.submitError}
                    onChangeContributorNote={dossier.setContributorNote}
                    onChangeHoneypot={dossier.setHoneypot}
                    onChangeTurnstileToken={dossier.setTurnstileToken}
                    onSelectStep={dossier.setActiveStep}
                    onSubmit={() => void dossier.handleSubmit()}
                  />
                }
                topSlot={
                  <CrossCheckPanel
                    lang={lang}
                    strings={strings}
                    enabled={dossier.crossCheckEnabled}
                    loading={dossier.crossCheckLoading}
                    error={dossier.crossCheckError}
                    report={dossier.crossCheckReport}
                    trendCount={dossier.publicTrendCount}
                    trendTitleById={dossier.trendTitleById}
                    onEnableAndRun={() => {
                      dossier.setCrossCheckEnabled(true);
                      void dossier.executeCrossCheck();
                    }}
                    onRefresh={() => void dossier.executeCrossCheck()}
                    onApplyCreatorRef={dossier.handleApplyCreatorRef}
                    onNavigate={(next) => onNavigate?.(next)}
                  />
                }
              />
            )}
            </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
