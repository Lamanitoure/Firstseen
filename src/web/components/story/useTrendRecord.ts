import { useEffect, useState } from "react";
import type { ExportedTrendPayload } from "../../types";

/** Loads one exported dossier. Interaction state belongs to the consuming surface. */
export function useTrendRecord(trendId: string) {
  const [trend, setTrend] = useState<ExportedTrendPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    fetch(`/data/${encodeURIComponent(trendId)}.json`)
      .then((response) => {
        if (!response.ok) throw new Error("Trend not found");
        return response.json() as Promise<ExportedTrendPayload>;
      })
      .then((payload) => {
        if (cancelled) return;
        setTrend(payload);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setTrend(null);
        setNotFound(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [trendId]);

  return { trend, loading, notFound };
}
