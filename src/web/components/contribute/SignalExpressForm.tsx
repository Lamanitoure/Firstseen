import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Search, Send } from "lucide-react";
import { getLocalizedCountryOptions } from "../../../core/iso";
import type {
  PublicServerFeatures,
  SignalCreateResult,
} from "../../../submissions/types";
import { t } from "../../i18n";
import type { RouteState } from "../../types";
import type { DraftCrossCheckReport } from "../../utils/relateCrossCheckPure";
import type { ExistingTrendOption } from "./ContributeModeBar";
import {
  buildSignalCrossCheckInput,
  buildSignalSubmitPayload,
  createInitialSignalDraft,
  isValidHttpsUrl,
  validateSignalDraft,
} from "./signalDraft";
import { SignalConfirmation } from "./SignalConfirmation";
import { TurnstileField } from "./TurnstileField";
import { UrlHealthBadge } from "./UrlHealthBadge";
import { useUrlChecker } from "./useUrlChecker";

interface SignalExpressFormProps {
  lang: string;
  strings: Record<string, string>;
  features: PublicServerFeatures;
  existingTrendOptions: ExistingTrendOption[];
  trendTitleById: Map<string, string>;
  prefillUrl?: string;
  targetTrendId?: string;
  onSwitchToDossier: () => void;
  onNavigate: (next: RouteState) => void;
}

export const SignalExpressForm: React.FC<SignalExpressFormProps> = ({
  lang,
  strings,
  features,
  existingTrendOptions,
  trendTitleById,
  prefillUrl,
  targetTrendId,
  onSwitchToDossier,
  onNavigate,
}) => {
  const [draft, setDraft] = useState(() =>
    createInitialSignalDraft(prefillUrl, targetTrendId)
  );
  const [touched, setTouched] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SignalCreateResult | null>(null);

  const [checkingArchive, setCheckingArchive] = useState(false);
  const [archiveReport, setArchiveReport] =
    useState<DraftCrossCheckReport | null>(null);

  const urlChecker = useUrlChecker();
  const { scheduleCheck, checkNow, getEntry } = urlChecker;
  const countryOptions = useMemo(() => getLocalizedCountryOptions(lang), [lang]);
  const validation = useMemo(() => validateSignalDraft(draft), [draft]);

  useEffect(() => {
    if (prefillUrl && isValidHttpsUrl(prefillUrl)) {
      scheduleCheck(prefillUrl);
    }
  }, [prefillUrl, scheduleCheck]);

  useEffect(() => {
    const crossInput = buildSignalCrossCheckInput(draft);
    if (!crossInput) {
      setArchiveReport(null);
      setCheckingArchive(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setCheckingArchive(true);
      fetch("/api/cross-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(crossInput),
      })
        .then((r) => (r.ok ? (r.json() as Promise<DraftCrossCheckReport>) : null))
        .then((data) => {
          if (!cancelled) setArchiveReport(data);
        })
        .catch(() => {
          if (!cancelled) setArchiveReport(null);
        })
        .finally(() => {
          if (!cancelled) setCheckingArchive(false);
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!validation.valid || submitting) return;
    if (features.turnstileSiteKey && !turnstileToken) return;

    setSubmitting(true);
    setSubmitError(null);

    const urlEntry = getEntry(draft.evidenceUrl);
    const payload = buildSignalSubmitPayload({
      draft,
      lang,
      honeypot,
      turnstileToken,
      urlCheck: urlEntry?.state === "done" ? urlEntry.result : null,
    });

    try {
      const res = await fetch("/api/signals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        trackingId?: string;
      } & Partial<SignalCreateResult>;

      if (!res.ok || !body.trackingId) {
        setSubmitError(body.error || t(strings, "contribute.submit_error"));
        return;
      }

      setResult(body as SignalCreateResult);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError(t(strings, "contribute.submit_error"));
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <SignalConfirmation
        lang={lang}
        strings={strings}
        result={result}
        trendTitleById={trendTitleById}
        onReset={() => {
          setResult(null);
          setDraft(createInitialSignalDraft());
          setTouched(false);
          setSubmitError(null);
          setTurnstileToken("");
        }}
        onOpenDossier={onSwitchToDossier}
        onNavigate={onNavigate}
      />
    );
  }

  const urlEntry = getEntry(draft.evidenceUrl);
  const matchingFindings = archiveReport?.findings ?? [];

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-12">
      <form
        noValidate
        onSubmit={(e) => void handleSubmit(e)}
        className="min-w-0 space-y-5 border border-hairline bg-surface p-6 lg:col-span-7"
      >
        {/* Field 1: Mode & target trend or free title */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1 border border-hairline bg-stone-warm p-1 text-xs">
            <button
              type="button"
              aria-pressed={draft.mode === "new_trend"}
              onClick={() => setDraft((d) => ({ ...d, mode: "new_trend" }))}
              className={`cursor-pointer px-3 py-1.5 transition-colors ${
                draft.mode === "new_trend"
                  ? "bg-ink font-semibold text-paper"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t(strings, "signal.mode_new_trend")}
            </button>
            <button
              type="button"
              disabled={existingTrendOptions.length === 0}
              aria-pressed={draft.mode === "earlier_trace"}
              onClick={() =>
                setDraft((d) => ({
                  ...d,
                  mode: "earlier_trace",
                  targetTrendId:
                    d.targetTrendId || existingTrendOptions[0]?.id || "",
                }))
              }
              className={`cursor-pointer px-3 py-1.5 transition-colors disabled:opacity-45 ${
                draft.mode === "earlier_trace"
                  ? "bg-ink font-semibold text-paper"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t(strings, "signal.mode_earlier_trace")}
            </button>
          </div>

          {draft.mode === "earlier_trace" ? (
            <label className="block text-xs font-medium text-ink">
              {t(strings, "contribute.select_existing_trend")}
              <select
                value={draft.targetTrendId}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, targetTrendId: e.target.value }))
                }
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              >
                {existingTrendOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.title}
                  </option>
                ))}
              </select>
              {touched && validation.errors.targetTrendId && (
                <span className="mt-1 block text-xs text-ochre-ink">
                  {t(strings, validation.errors.targetTrendId)}
                </span>
              )}
            </label>
          ) : (
            <label className="block text-xs font-medium text-ink">
              {t(strings, "signal.field_title_label")}
              <input
                type="text"
                value={draft.trendTitle}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, trendTitle: e.target.value }))
                }
                placeholder={t(strings, "signal.field_title_placeholder")}
                className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
              />
            </label>
          )}
        </div>

        {/* Field 2: Public Evidence URL */}
        <label className="block text-xs font-medium text-ink">
          {t(strings, "signal.field_url_label")}
          <input
            type="url"
            value={draft.evidenceUrl}
            onChange={(e) => {
              const nextUrl = e.target.value;
              setDraft((d) => ({ ...d, evidenceUrl: nextUrl }));
              scheduleCheck(nextUrl);
            }}
            onBlur={() => void checkNow(draft.evidenceUrl)}
            placeholder="https://"
            className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
          />
          <UrlHealthBadge entry={urlEntry} strings={strings} />
          {touched && validation.errors.evidenceUrl && (
            <span className="mt-1 block text-xs text-ochre-ink">
              {t(strings, validation.errors.evidenceUrl)}
            </span>
          )}
        </label>

        {/* Field 3: Approximate Date + Optional Country */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-medium text-ink">
            {t(strings, "signal.field_date_label")}
            <input
              type="text"
              value={draft.publishedApprox}
              onChange={(e) =>
                setDraft((d) => ({ ...d, publishedApprox: e.target.value }))
              }
              placeholder={t(strings, "signal.field_date_placeholder")}
              className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
            />
            {touched && validation.errors.publishedApprox && (
              <span className="mt-1 block text-xs text-ochre-ink">
                {t(strings, validation.errors.publishedApprox)}
              </span>
            )}
          </label>

          <label className="block text-xs font-medium text-ink">
            {t(strings, "signal.field_country_label")}
            <select
              value={draft.country}
              onChange={(e) =>
                setDraft((d) => ({ ...d, country: e.target.value }))
              }
              className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
            >
              <option value="">
                {t(strings, "contribute.country_unspecified")}
              </option>
              {countryOptions.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Field 4: Short explanatory note */}
        <label className="block text-xs font-medium text-ink">
          {t(strings, "signal.field_note_label")}
          <textarea
            rows={3}
            value={draft.note}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            placeholder={t(strings, "signal.field_note_placeholder")}
            className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
          />
          {touched && validation.errors.note && (
            <span className="mt-1 block text-xs text-ochre-ink">
              {t(strings, validation.errors.note)}
            </span>
          )}
        </label>

        <TurnstileField
          honeypot={honeypot}
          turnstileSiteKey={features.turnstileSiteKey}
          onChangeHoneypot={setHoneypot}
          onChangeTurnstileToken={setTurnstileToken}
        />

        {submitError && (
          <p
            role="alert"
            className="border border-ochre-ink/40 bg-paper p-3 text-xs text-ochre-ink"
          >
            {submitError}
          </p>
        )}

        <button
          type="submit"
          disabled={
            submitting ||
            (Boolean(features.turnstileSiteKey) && turnstileToken.length === 0)
          }
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-ink px-4 py-2.5 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {submitting
              ? t(strings, "contribute.submitting")
              : t(strings, "signal.submit_cta")}
          </span>
        </button>
      </form>

      <aside className="min-w-0 space-y-4 lg:col-span-5">
        <section className="border border-hairline bg-surface p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-lapis-ink">
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "signal.archive_check_title")}</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            {t(strings, "signal.archive_check_desc")}
          </p>

          {checkingArchive && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>{t(strings, "contribute.url_checking")}</span>
            </p>
          )}

          {!checkingArchive && archiveReport && (
            <div className="mt-4 border-t border-hairline pt-3 text-xs">
              {matchingFindings.length === 0 ? (
                <p className="flex items-center gap-1.5 text-forest-ink">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t(strings, "signal.archive_check_clear")}</span>
                </p>
              ) : (
                <div className="space-y-2.5">
                  {matchingFindings.map((finding) => (
                    <div
                      key={finding.id}
                      className="border border-ochre-ink/40 bg-paper p-3"
                    >
                      <p className="flex items-center gap-1.5 font-semibold text-ochre-ink">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t(strings, "signal.archive_match_found")}</span>
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {finding.trendIds.map((tid) => (
                          <a
                            key={tid}
                            href={`/${lang}/trend/${tid}/`}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({ view: "trend", lang, trendId: tid });
                            }}
                            className="font-medium text-lapis-ink underline underline-offset-4 hover:text-ink"
                          >
                            {trendTitleById.get(tid) ?? tid}
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="border border-hairline bg-paper p-5 text-xs leading-relaxed text-ink-muted">
          <p className="font-semibold text-ink">
            {t(strings, "signal.how_it_works_title")}
          </p>
          <p className="mt-1.5">{t(strings, "signal.how_it_works_desc")}</p>
        </section>
      </aside>
    </div>
  );
};
