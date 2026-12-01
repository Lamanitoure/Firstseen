import { useEffect, useState } from "react";
import { TrendSchema, type Trend } from "../../../schema/trend.schema";
import type { ContributionMode, SignalRecord } from "../../../submissions/types";
import { t } from "../../i18n";
import type { AppConfig, ExportedTrendPayload } from "../../types";
import {
  hydrateDraftFromSignal,
  hydrateDraftFromTrend,
} from "./draftHydration";
import type { HydratedContributeDraft } from "./draftTypes";

interface UseDossierHydrationInput {
  isExistingTrend: boolean;
  targetTrendId?: string;
  mode: ContributionMode;
  signalPrefill?: SignalRecord;
  config: AppConfig;
  existingTrendIds: ReadonlySet<string>;
  strings: Record<string, string>;
  onBaseTrend: (trend: Trend | null) => void;
  onHydrated: (draft: HydratedContributeDraft, contributorNote?: string) => void;
  onEvidenceUrl: (url: string) => void;
}

export function useDossierHydration({
  isExistingTrend,
  targetTrendId,
  mode,
  signalPrefill,
  config,
  existingTrendIds,
  strings,
  onBaseTrend,
  onHydrated,
  onEvidenceUrl,
}: UseDossierHydrationInput) {
  const [loading, setLoading] = useState(
    () => isExistingTrend || Boolean(signalPrefill)
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isExistingTrend && !signalPrefill) {
      onBaseTrend(null);
      setLoading(false);
      return;
    }
    let cancelled = false;

    if (signalPrefill && (!isExistingTrend || !targetTrendId)) {
      const dossier = hydrateDraftFromSignal(
        signalPrefill,
        config,
        null,
        existingTrendIds
      );
      onHydrated(dossier.draft, dossier.contributorNote);
      onBaseTrend(null);
      setLoading(false);
      if (signalPrefill.evidenceUrl) {
        onEvidenceUrl(signalPrefill.evidenceUrl);
      }
      return;
    }

    if (!targetTrendId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    fetch(`/data/${encodeURIComponent(targetTrendId)}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<ExportedTrendPayload>;
      })
      .then((payload) => {
        if (cancelled) return;
        const parsedBaseTrend = TrendSchema.safeParse(payload);
        onBaseTrend(parsedBaseTrend.success ? parsedBaseTrend.data : null);
        if (signalPrefill) {
          const dossier = hydrateDraftFromSignal(
            signalPrefill,
            config,
            payload,
            existingTrendIds
          );
          onHydrated(dossier.draft, dossier.contributorNote);
          if (signalPrefill.evidenceUrl) {
            onEvidenceUrl(signalPrefill.evidenceUrl);
          }
          return;
        }
        onHydrated(hydrateDraftFromTrend(payload, mode, config));
      })
      .catch(() => {
        if (!cancelled) {
          setError(t(strings, "contribute.prefill_failed"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isExistingTrend,
    targetTrendId,
    mode,
    signalPrefill,
    config,
    existingTrendIds,
    strings,
    onBaseTrend,
    onHydrated,
    onEvidenceUrl,
  ]);

  return { hydrateLoading: loading, hydrateError: error };
}
