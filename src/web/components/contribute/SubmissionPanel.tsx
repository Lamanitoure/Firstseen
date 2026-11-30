import React, { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import type { ContributionMode } from "../../../submissions/types";
import { t } from "../../i18n";
import type { HumanDiagnostic, WizardStep } from "./contributeDraft";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

interface SubmissionPanelProps {
  mode: ContributionMode;
  strings: Record<string, string>;
  diagnostics: HumanDiagnostic[];
  isValid: boolean;
  contributorNote: string;
  honeypot: string;
  turnstileSiteKey: string | null;
  turnstileToken: string;
  submitting: boolean;
  submitError: string | null;
  onChangeContributorNote: (v: string) => void;
  onChangeHoneypot: (v: string) => void;
  onChangeTurnstileToken: (v: string) => void;
  onSelectStep: (step: WizardStep) => void;
  onSubmit: () => void;
}

export const SubmissionPanel: React.FC<SubmissionPanelProps> = ({
  mode,
  strings,
  diagnostics,
  isValid,
  contributorNote,
  honeypot,
  turnstileSiteKey,
  turnstileToken,
  submitting,
  submitError,
  onChangeContributorNote,
  onChangeHoneypot,
  onChangeTurnstileToken,
  onSelectStep,
  onSubmit,
}) => {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey || !widgetRef.current) return;
    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !widgetRef.current || !window.turnstile) return;
      if (widgetIdRef.current) return;
      widgetIdRef.current = window.turnstile.render(widgetRef.current, {
        sitekey: turnstileSiteKey,
        callback: (token) => onChangeTurnstileToken(token),
        "expired-callback": () => onChangeTurnstileToken(""),
        "error-callback": () => onChangeTurnstileToken(""),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src^="https://challenges.cloudflare.com/turnstile/"]'
      );
      if (existingScript) {
        existingScript.addEventListener("load", mountWidget);
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = mountWidget;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [turnstileSiteKey, onChangeTurnstileToken]);

  const canSubmit =
    isValid && !submitting && (!turnstileSiteKey || turnstileToken.length > 0);

  return (
    <section className="space-y-4 border border-hairline bg-surface p-5">
      <div className="border-b border-hairline pb-3">
        <h2 className="font-display text-lg font-semibold text-ink">
          {t(strings, "contribute.submit_section_title")}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {t(strings, "contribute.submit_section_desc")}
        </p>
      </div>

      {isValid ? (
        <div className="flex items-start gap-2 border border-hairline bg-paper p-3 text-xs text-forest-ink">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-medium">{t(strings, "contribute.human_ready")}</span>
        </div>
      ) : (
        <div className="space-y-2 border border-hairline bg-paper p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ochre-ink">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t(strings, "contribute.human_missing_heading")}</span>
          </p>
          <ul className="space-y-1.5 text-xs text-ink">
            {diagnostics.slice(0, 6).map((item, idx) => (
              <li key={`${item.path}-${idx}`}>
                <button
                  type="button"
                  onClick={() => onSelectStep(item.step)}
                  className="cursor-pointer text-start text-ochre-ink underline-offset-4 hover:underline"
                >
                  {item.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(mode === "correction" || mode === "earlier_trace") && (
        <label className="block text-xs font-medium text-ink">
          {t(strings, "contribute.moderator_note_label")}
          <textarea
            rows={2}
            value={contributorNote}
            onChange={(e) => onChangeContributorNote(e.target.value)}
            placeholder={t(strings, "contribute.moderator_note_placeholder")}
            className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-xs text-ink focus:border-lapis focus:outline-none"
          />
        </label>
      )}

      {/* Invisible honeypot field for automated bot filtering when Turnstile is inactive */}
      <div className="sr-only" aria-hidden="true">
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => onChangeHoneypot(e.target.value)}
          />
        </label>
      </div>

      {turnstileSiteKey && <div ref={widgetRef} className="min-h-[65px]" />}

      {submitError && (
        <p
          role="alert"
          className="border border-ochre-ink/40 bg-paper p-3 text-xs text-ochre-ink"
        >
          {submitError}
        </p>
      )}

      <button
        type="button"
        disabled={!canSubmit}
        onClick={onSubmit}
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
            : t(strings, "contribute.submit_cta")}
        </span>
      </button>
    </section>
  );
};
