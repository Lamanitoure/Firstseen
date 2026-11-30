import { pickLocalizedText, pickOriginalText } from "../../../core/iso";
import type { AppConfig, ExportedTrendPayload } from "../../types";

export interface DagLayoutResult {
  width: number;
  height: number;
  nodeW: number;
  nodeH: number;
  positions: Map<string, { x: number; y: number }>;
}

export function computeDagLayout(
  journey: ExportedTrendPayload["journey"]
): DagLayoutResult {
  const byId = new Map(journey.map((s) => [s.id, s]));
  const depthCache = new Map<string, number>();

  const getDepth = (id: string, visiting = new Set<string>()): number => {
    if (depthCache.has(id)) return depthCache.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const step = byId.get(id);
    if (!step || step.derives_from.length === 0) {
      depthCache.set(id, 0);
      return 0;
    }
    const d =
      1 +
      Math.max(...step.derives_from.map((edge) => getDepth(edge.id, visiting)));
    depthCache.set(id, d);
    return d;
  };

  const columns = new Map<number, ExportedTrendPayload["journey"]>();
  for (const step of journey) {
    const col = getDepth(step.id);
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col)!.push(step);
  }

  const maxCol = Math.max(0, ...columns.keys());
  const colWidth = 235;
  const rowHeight = 118;
  const padX = 28;
  const padY = 30;
  const nodeW = 190;
  const nodeH = 82;

  const maxRows = Math.max(
    1,
    ...Array.from(columns.values()).map((arr) => arr.length)
  );
  const width = Math.max(680, padX * 2 + (maxCol + 1) * colWidth);
  const height = Math.max(260, padY * 2 + maxRows * rowHeight);

  const positions = new Map<string, { x: number; y: number }>();
  for (const [colIdx, colSteps] of columns.entries()) {
    colSteps.forEach((step, rowIdx) => {
      positions.set(step.id, {
        x: padX + colIdx * colWidth,
        y: padY + rowIdx * rowHeight,
      });
    });
  }

  return { width, height, nodeW, nodeH, positions };
}

export function filterStorySteps(
  journey: ExportedTrendPayload["journey"],
  activeTab: "timeline" | "graph" | "map",
  selectedStepId: string | null,
  activeCountry: string | null,
  highlightedChain: Set<string>
): ExportedTrendPayload["journey"] {
  return journey.filter((step) => {
    if (activeTab === "timeline") {
      if (activeCountry && highlightedChain.size > 0) {
        return highlightedChain.has(step.id);
      }
      return true;
    }
    if (selectedStepId) {
      return step.id === selectedStepId;
    }
    if (activeCountry && highlightedChain.size > 0) {
      return highlightedChain.has(step.id);
    }
    return true;
  });
}

export function resolveAdjacentStepId(
  steps: ExportedTrendPayload["journey"],
  currentStepId: string | null,
  delta: 1 | -1
): string | null {
  if (steps.length === 0) return null;
  if (!currentStepId) {
    return delta >= 0 ? steps[0].id : steps[steps.length - 1].id;
  }
  const idx = steps.findIndex((s) => s.id === currentStepId);
  if (idx === -1) return steps[0].id;
  const nextIdx = (idx + delta + steps.length) % steps.length;
  return steps[nextIdx].id;
}

export function buildStoryJsonLd(
  trend: ExportedTrendPayload,
  lang: string,
  config: AppConfig,
  appName: string,
  interpretation: string,
  pageUrl: string
): Record<string, unknown> {
  const title = pickOriginalText(trend.names, trend.name_origin_locale);
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": pageUrl,
        url: pageUrl,
        name: title,
        description: summary,
        inLanguage: lang,
        license: trend.meta.license,
        dateModified: trend.meta.last_verified,
      },
      ...trend.claims.map((claim) => ({
        "@type": "ClaimReview",
        url: `${pageUrl}#claim-${claim.id}`,
        claimReviewed: pickLocalizedText(
          claim.text,
          lang,
          config.default_locale
        ),
        author: { "@type": "Organization", name: appName },
        reviewRating: {
          "@type": "Rating",
          alternateName: `${claim.certainty} (${interpretation})`,
        },
      })),
    ],
  };
}
