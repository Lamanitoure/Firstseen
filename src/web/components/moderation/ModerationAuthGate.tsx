import React, { useState } from "react";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import type { ModerationAuthStatus } from "../../../submissions/types";
import { t } from "../../i18n";

interface ModerationAuthGateProps {
  strings: Record<string, string>;
  status: ModerationAuthStatus;
  onAuthenticated: (token: string) => void;
}

export const ModerationAuthGate: React.FC<ModerationAuthGateProps> = ({
  strings,
  status,
  onAuthenticated,
}) => {
  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSetup = !status.configured;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || submitting) return;
    setSubmitting(true);
    setError(null);

    const endpoint = isSetup
      ? "/api/moderation/setup"
      : "/api/moderation/login";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!res.ok || !payload.token) {
        setError(
          payload.error === "passcode_too_short"
            ? t(strings, "moderation.passcode_too_short")
            : t(strings, "moderation.auth_failed")
        );
        return;
      }
      onAuthenticated(payload.token);
    } catch {
      setError(t(strings, "moderation.auth_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-5 py-16 sm:px-8">
      <div className="border border-hairline bg-surface p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-lapis-ink">
          {isSetup ? (
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          ) : (
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{t(strings, "moderation.kicker")}</span>
        </div>

        <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
          {isSetup
            ? t(strings, "moderation.setup_title")
            : t(strings, "moderation.login_title")}
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {isSetup
            ? t(strings, "moderation.setup_desc")
            : t(strings, "moderation.login_desc")}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <label className="block text-xs font-medium text-ink">
            {t(strings, "moderation.passcode_label")}
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              autoComplete={isSetup ? "new-password" : "current-password"}
              className="mt-1.5 w-full border border-hairline bg-paper px-3 py-2 text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="border border-ochre-ink/40 bg-paper p-2.5 text-xs text-ochre-ink"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !passcode.trim()}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-ink px-4 py-2.5 text-xs font-semibold text-paper transition-colors hover:bg-lapis hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isSetup
                ? t(strings, "moderation.setup_cta")
                : t(strings, "moderation.login_cta")}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
