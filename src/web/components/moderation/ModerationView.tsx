import React, { useCallback, useEffect, useMemo, useState } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import type { Trend } from "../../../schema/trend.schema";
import type {
  ModerationAuthStatus,
  SignalRecord,
  StoredSubmission,
} from "../../../submissions/types";
import { t } from "../../i18n";
import type { RouteState } from "../../types";
import { ModerationAuthGate } from "./ModerationAuthGate";
import { ModerationCard } from "./ModerationCard";
import { SignalModerationCard } from "./SignalModerationCard";
import {
  buildUnifiedModerationQueue,
  type ModerationQueueTypeFilter,
  type ModerationStatusFilter,
} from "./moderationPivotUtils";

interface ModerationViewProps {
  lang: string;
  strings: Record<string, string>;
  token?: string | null;
  onTokenChange?: (next: string | null) => void;
  onArchiveUpdated: () => void;
  onNavigate?: (next: RouteState) => void;
}

export const ModerationView: React.FC<ModerationViewProps> = ({
  lang,
  strings,
  token,
  onTokenChange,
  onArchiveUpdated,
  onNavigate,
}) => {
  const [authStatus, setAuthStatus] = useState<ModerationAuthStatus | null>(
    null
  );
  const [localToken, setLocalToken] = useState<string | null>(token ?? null);
  const activeToken = token !== undefined ? token : localToken;

  const updateToken = useCallback(
    (next: string | null) => {
      setLocalToken(next);
      onTokenChange?.(next);
    },
    [onTokenChange]
  );

  const [signals, setSignals] = useState<SignalRecord[]>([]);
  const [items, setItems] = useState<StoredSubmission[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] =
    useState<ModerationStatusFilter>("pending");
  const [typeFilter, setTypeFilter] =
    useState<ModerationQueueTypeFilter>("all");

  useEffect(() => {
    fetch("/api/moderation/status")
      .then((r) => (r.ok ? (r.json() as Promise<ModerationAuthStatus>) : null))
      .then((data) => {
        if (data) setAuthStatus(data);
      })
      .catch(() => {
        setError(t(strings, "moderation.load_error"));
      });
  }, [strings]);

  const loadQueue = useCallback(
    async (bearer: string) => {
      setLoading(true);
      setError(null);
      try {
        const [subRes, sigRes] = await Promise.all([
          fetch("/api/moderation/submissions", {
            headers: { authorization: `Bearer ${bearer}` },
          }),
          fetch("/api/moderation/signals", {
            headers: { authorization: `Bearer ${bearer}` },
          }),
        ]);

        if (subRes.status === 401 || sigRes.status === 401) {
          updateToken(null);
          return;
        }
        if (!subRes.ok || !sigRes.ok) {
          throw new Error(`HTTP ${subRes.status}/${sigRes.status}`);
        }

        const [subPayload, sigPayload] = (await Promise.all([
          subRes.json(),
          sigRes.json(),
        ])) as [
          { items?: StoredSubmission[] },
          { items?: SignalRecord[] },
        ];

        setItems(subPayload.items ?? []);
        setSignals(sigPayload.items ?? []);
      } catch {
        setError(t(strings, "moderation.load_error"));
      } finally {
        setLoading(false);
      }
    },
    [strings, updateToken]
  );

  useEffect(() => {
    if (activeToken) {
      void loadQueue(activeToken);
    }
  }, [activeToken, loadQueue]);

  const handleSubmissionAction = async (
    id: string,
    action: "approve" | "reject",
    reviewNote?: string,
    editedCandidate?: Trend
  ) => {
    if (!activeToken || busyId) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(
        `/api/moderation/submissions/${encodeURIComponent(id)}/${action}`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            reviewNote: reviewNote?.trim() || undefined,
            ...(editedCandidate ? { candidate: editedCandidate } : {}),
          }),
        }
      );
      if (res.status === 401) {
        updateToken(null);
        return;
      }
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(errBody.error || t(strings, "moderation.action_error"));
        return;
      }
      const payload = (await res.json()) as { item: StoredSubmission };
      setItems((prev) =>
        prev.map((entry) => (entry.id === id ? payload.item : entry))
      );

      if (action === "approve") {
        if (payload.item.provider === "local") {
          onArchiveUpdated();
        }
        if (payload.item.sourceSignalId) {
          void loadQueue(activeToken);
        }
      }
    } catch {
      setError(t(strings, "moderation.action_error"));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSignal = async (id: string, reviewNote?: string) => {
    if (!activeToken || busyId) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(
        `/api/moderation/signals/${encodeURIComponent(id)}/reject`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            reviewNote: reviewNote?.trim() || undefined,
          }),
        }
      );
      if (res.status === 401) {
        updateToken(null);
        return;
      }
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(errBody.error || t(strings, "moderation.action_error"));
        return;
      }
      const payload = (await res.json()) as { item: SignalRecord };
      setSignals((prev) =>
        prev.map((entry) => (entry.id === id ? payload.item : entry))
      );
    } catch {
      setError(t(strings, "moderation.action_error"));
    } finally {
      setBusyId(null);
    }
  };

  const handlePromoteSignal = (signal: SignalRecord) => {
    onNavigate?.({
      view: "contribute",
      lang,
      lane: "dossier",
      mode:
        signal.mode === "earlier_trace" && signal.targetTrendId
          ? "earlier_trace"
          : "new",
      trendId: signal.targetTrendId,
      prefillUrl: signal.evidenceUrl,
      signalId: signal.id,
      signalPrefill: signal,
    });
  };

  const visibleEntries = useMemo(
    () =>
      buildUnifiedModerationQueue({
        signals,
        submissions: items,
        typeFilter,
        statusFilter,
      }),
    [signals, items, typeFilter, statusFilter]
  );

  const pendingSignalsCount = useMemo(
    () => signals.filter((s) => s.status === "pending").length,
    [signals]
  );
  const pendingSubmissionsCount = useMemo(
    () => items.filter((s) => s.status === "pending").length,
    [items]
  );

  if (!authStatus && !error) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-16 text-sm text-ink-muted sm:px-8">
        {t(strings, "app.loading")}
      </div>
    );
  }

  if (!activeToken && authStatus) {
    return (
      <ModerationAuthGate
        strings={strings}
        status={authStatus}
        onAuthenticated={(newToken) => updateToken(newToken)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="font-mono-tabular text-xs font-medium text-lapis-ink">
            {t(strings, "moderation.kicker")}
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink">
            {t(strings, "moderation.title")}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {t(strings, "moderation.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-hairline bg-stone-warm p-1 text-xs">
            {(
              [
                ["all", t(strings, "moderation.queue_all")],
                [
                  "signals",
                  `${t(strings, "moderation.queue_signals")} (${pendingSignalsCount})`,
                ],
                [
                  "submissions",
                  `${t(strings, "moderation.queue_dossiers")} (${pendingSubmissionsCount})`,
                ],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={typeFilter === key}
                onClick={() => setTypeFilter(key)}
                className={`cursor-pointer px-2.5 py-1 transition-colors ${
                  typeFilter === key
                    ? "bg-lapis font-semibold text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center border border-hairline bg-stone-warm p-1 text-xs">
            <button
              type="button"
              aria-pressed={statusFilter === "pending"}
              onClick={() => setStatusFilter("pending")}
              className={`cursor-pointer px-3 py-1 transition-colors ${
                statusFilter === "pending"
                  ? "bg-ink font-semibold text-paper"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t(strings, "moderation.filter_pending")}
            </button>
            <button
              type="button"
              aria-pressed={statusFilter === "all"}
              onClick={() => setStatusFilter("all")}
              className={`cursor-pointer px-3 py-1 transition-colors ${
                statusFilter === "all"
                  ? "bg-ink font-semibold text-paper"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t(strings, "moderation.filter_all")}
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => activeToken && void loadQueue(activeToken)}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-surface px-3 py-2 text-xs font-medium text-ink hover:border-ink disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{t(strings, "moderation.refresh")}</span>
          </button>

          <button
            type="button"
            onClick={() => updateToken(null)}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-surface px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(strings, "moderation.sign_out")}</span>
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-6 border border-ochre-ink/40 bg-surface p-4 text-xs text-ochre-ink"
        >
          {error}
        </p>
      )}

      {loading && items.length === 0 && signals.length === 0 ? (
        <p className="mt-8 text-sm text-ink-muted">{t(strings, "app.loading")}</p>
      ) : visibleEntries.length === 0 ? (
        <div className="mt-8 border border-hairline bg-surface p-8 text-center">
          <p className="text-sm text-ink-muted">
            {t(strings, "moderation.empty")}
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {visibleEntries.map((entry) =>
            entry.kind === "signal" ? (
              <SignalModerationCard
                key={entry.item.id}
                lang={lang}
                signal={entry.item}
                strings={strings}
                busy={busyId === entry.item.id}
                onPromote={handlePromoteSignal}
                onReject={(id, note) => void handleRejectSignal(id, note)}
                onNavigate={(next) => onNavigate?.(next)}
              />
            ) : (
              <ModerationCard
                key={entry.item.id}
                item={entry.item}
                strings={strings}
                busy={busyId === entry.item.id}
                onApprove={(id, note, editedCandidate) =>
                  void handleSubmissionAction(
                    id,
                    "approve",
                    note,
                    editedCandidate
                  )
                }
                onReject={(id, note) =>
                  void handleSubmissionAction(id, "reject", note)
                }
              />
            )
          )}
        </div>
      )}
    </div>
  );
};
