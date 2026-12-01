import { useCallback, useState } from "react";
import type { Trend } from "../../../schema/trend.schema";
import type { ArchiveOperation } from "../../../submissions/proposal";
import type { ContributionMode, SubmissionCreateResult, UrlCheckResult } from "../../../submissions/types";
import { t } from "../../i18n";
import type { ContentDraft } from "./draftTypes";

interface UseDossierSubmissionInput {
  mode: ContributionMode;
  trend: Trend | null;
  operations: ArchiveOperation[];
  contents: ContentDraft[];
  collectDoneResults: (urls: string[]) => UrlCheckResult[];
  sourceSignalId?: string;
  contributorNote: string;
  honeypot: string;
  turnstileToken: string;
  isReady: boolean;
  strings: Record<string, string>;
}

/** Owns the submission request and its transient UI state. */
export function useDossierSubmission(input: UseDossierSubmissionInput) {
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<SubmissionCreateResult | null>(null);

  const submit = useCallback(async () => {
    if (submitting || !input.isReady || !input.trend) return;
    setSubmitting(true);
    setSubmitError(null);
    const urls = input.contents.flatMap((step) => [step.url, ...step.sources.map((source) => source.url)]);
    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: input.mode,
          proposal: { targetTrendId: input.trend.id, operations: input.operations },
          contributorNote: input.contributorNote.trim() || undefined,
          sourceSignalId: input.sourceSignalId,
          origin: "human",
          website: input.honeypot,
          turnstileToken: input.turnstileToken || undefined,
          urlChecks: input.collectDoneResults(urls),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; trackingId?: string } & Partial<SubmissionCreateResult>;
      if (!response.ok || !payload.trackingId) {
        setSubmitError(payload.error || t(input.strings, "contribute.submit_error"));
        return;
      }
      setSubmittedResult(payload as SubmissionCreateResult);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError(t(input.strings, "contribute.submit_error"));
    } finally {
      setSubmitting(false);
    }
  }, [input, submitting]);

  const clearResult = useCallback(() => setSubmittedResult(null), []);
  const clearError = useCallback(() => setSubmitError(null), []);
  return { submitting, submitError, submittedResult, submit, clearResult, clearError };
}
