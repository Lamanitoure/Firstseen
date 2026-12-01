import { useCallback, useEffect, useMemo, useState } from "react";
import type { AppConfig } from "../../types";
import {
  runDraftCrossCheckInRelate,
  type DraftCrossCheckReport,
} from "../../utils/relateCrossCheck";
import type { ContentDraft, CreatorDraft } from "./draftTypes";

interface UseDossierCrossCheckInput {
  trendId: string;
  motifsRaw: string;
  creators: CreatorDraft[];
  contents: ContentDraft[];
  platforms: AppConfig["platforms"];
  excludedTrendIds: ReadonlySet<string>;
}

export function useDossierCrossCheck({
  trendId,
  motifsRaw,
  creators,
  contents,
  platforms,
  excludedTrendIds,
}: UseDossierCrossCheckInput) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<DraftCrossCheckReport | null>(null);

  const draft = useMemo(
    () => ({
      trendId,
      motifs: motifsRaw
        .split(",")
        .map((motif) => motif.trim())
        .filter(Boolean),
      creators: creators.map((creator) => ({
        id: creator.id,
        display: creator.display,
        ...(creator.ref.trim() ? { ref: creator.ref.trim() } : {}),
      })),
      contents: contents.map((content) => ({
        id: content.id,
        platform: content.platform,
        account: content.account,
        published: content.published,
        url: content.url,
      })),
    }),
    [trendId, motifsRaw, creators, contents]
  );

  const execute = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextReport = await runDraftCrossCheckInRelate(
        draft,
        platforms,
        new Set(excludedTrendIds)
      );
      setReport(nextReport);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Relate cross-check failed"
      );
    } finally {
      setLoading(false);
    }
  }, [draft, platforms, excludedTrendIds]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => {
      void execute();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [enabled, execute]);

  return {
    crossCheckEnabled: enabled,
    setCrossCheckEnabled: setEnabled,
    crossCheckLoading: loading,
    crossCheckError: error,
    crossCheckReport: report,
    executeCrossCheck: execute,
  };
}
