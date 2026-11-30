import React, { useCallback, useEffect, useState } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import type {
  ModerationAuthStatus,
  StoredSubmission,
} from "../../../submissions/types";
import { t } from "../../i18n";
import { ModerationAuthGate } from "./ModerationAuthGate";
import { ModerationCard } from "./ModerationCard";

interface ModerationViewProps {
  strings: Record<string, string>;
  onArchiveUpdated: () => void;
}

export const ModerationView: React.FC<ModerationViewProps> = ({
  strings,
  onArchiveUpdated,
}) => {
  const [authStatus, setAuthStatus] = useState<ModerationAuthStatus | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [items, setItems] = useState<StoredSubmission[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");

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
        const res = await fetch("/api/moderation/submissions", {
          headers: { authorization: `Bearer ${bearer}` },
        });
        if (res.status === 401) {
          setToken(null);
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as { items?: StoredSubmission[] };
        setItems(payload.items ?? []);
      } catch {
        setError(t(strings, "moderation.load_error"));
      } finally {
        setLoading(false);
      }
    },
    [strings]
  );

  useEffect(() => {
    if (token) {
      void loadQueue(token);
    }
  }, [token, loadQueue]);

  const handleAction = async (
    id: string,
    action: "approve" | "reject",
    reviewNote?: string
  ) => {
    if (!token || busyId) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(
        `/api/moderation/submissions/${encodeURIComponent(id)}/${action}`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ reviewNote }),
        }
      );
      if (res.status === 401) {
        setToken(null);
        return;
      }
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setError(errBody.error || t(strings, "moderation.action_error"));
        return;
      }
      const payload = (await res.json()) as { item: StoredSubmission };
      setItems((prev) =>
        prev.map((entry) => (entry.id === id ? payload.item : entry))
      );
      if (action === "approve" && payload.item.provider === "local") {
        onArchiveUpdated();
      }
    } catch {
      setError(t(strings, "moderation.action_error"));
    } finally {
      setBusyId(null);
    }
  };

  if (!authStatus && !error) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-16 text-sm text-ink-muted sm:px-8">
        {t(strings, "app.loading")}
      </div>
    );
  }

  if (!token && authStatus) {
    return (
      <ModerationAuthGate
        strings={strings}
        status={authStatus}
        onAuthenticated={(newToken) => setToken(newToken)}
      />
    );
  }

  const visibleItems =
    filter === "pending"
      ? items.filter((item) => item.status === "pending")
      : items;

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
            <button
              type="button"
              onClick={() => setFilter("pending")}
              className={`cursor-pointer px-3 py-1 transition-colors ${
                filter === "pending"
                  ? "bg-ink font-semibold text-paper"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t(strings, "moderation.filter_pending")}
            </button>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`cursor-pointer px-3 py-1 transition-colors ${
                filter === "all"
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
            onClick={() => token && void loadQueue(token)}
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
            onClick={() => setToken(null)}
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

      {loading && items.length === 0 ? (
        <p className="mt-8 text-sm text-ink-muted">{t(strings, "app.loading")}</p>
      ) : visibleItems.length === 0 ? (
        <div className="mt-8 border border-hairline bg-surface p-8 text-center">
          <p className="text-sm text-ink-muted">{t(strings, "moderation.empty")}</p>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {visibleItems.map((item) => (
            <ModerationCard
              key={item.id}
              item={item}
              strings={strings}
              busy={busyId === item.id}
              onApprove={(id, note) => void handleAction(id, "approve", note)}
              onReject={(id, note) => void handleAction(id, "reject", note)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
