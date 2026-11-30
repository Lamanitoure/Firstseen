import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { pickOriginalText } from "../core/iso";
import {
  evaluateCrossCheckResponses,
  type DraftCrossCheckInput,
  type DraftCrossCheckReport,
  type RelateContentUrlRow,
  type RelateCreatorRow,
  type RelateMotifRow,
  type RelateTrendDateRow,
} from "../web/utils/relateCrossCheckPure";

export function runServerCrossCheck(
  trends: Trend[],
  config: AppConfig,
  draft: DraftCrossCheckInput,
  excludedTrendIds?: Set<string>
): DraftCrossCheckReport {
  const urlRows: RelateContentUrlRow[] = [];
  const creatorMap = new Map<
    string,
    {
      creator_uid: string;
      display: string;
      global_ref: string;
      accounts: Set<string>;
      trend_ids: Set<string>;
    }
  >();
  const motifMap = new Map<string, Set<string>>();
  const dateRows: RelateTrendDateRow[] = [];

  for (const trend of trends) {
    const trendName = pickOriginalText(trend.names, trend.name_origin_locale);

    let earliest = "";
    for (const content of trend.contents) {
      urlRows.push({
        url: content.url,
        step_id: content.id,
        trend_id: trend.id,
        trend_name: trendName,
      });
      if (!earliest || content.published < earliest) {
        earliest = content.published;
      }

      const creator = trend.creators.find((c) => c.id === content.creator);
      const ref = creator?.ref?.trim() || `creator:${(creator?.display ?? content.creator).toLowerCase()}`;
      const display = creator?.display ?? content.creator;
      let entry = creatorMap.get(ref);
      if (!entry) {
        entry = {
          creator_uid: `${trend.id}:${content.creator}`,
          display,
          global_ref: creator?.ref?.trim() ?? "",
          accounts: new Set(),
          trend_ids: new Set(),
        };
        creatorMap.set(ref, entry);
      }
      entry.accounts.add(`${content.platform}:${content.account}`);
      entry.trend_ids.add(trend.id);
    }

    if (earliest) {
      dateRows.push({ trend_id: trend.id, earliest_published: earliest });
    }

    for (const motif of trend.motifs) {
      if (!motifMap.has(motif)) motifMap.set(motif, new Set());
      motifMap.get(motif)!.add(trend.id);
    }
  }

  const creatorRows: RelateCreatorRow[] = Array.from(creatorMap.values()).map((entry) => ({
    creator_uid: entry.creator_uid,
    display: entry.display,
    global_ref: entry.global_ref,
    accounts: Array.from(entry.accounts),
    trend_ids: Array.from(entry.trend_ids),
  }));

  const motifRows: RelateMotifRow[] = Array.from(motifMap.entries()).map(
    ([motif_id, trendIds]) => ({
      motif_id,
      trend_ids: Array.from(trendIds),
    })
  );

  const findings = evaluateCrossCheckResponses(
    draft,
    config.platforms,
    { urlRows, creatorRows, motifRows, dateRows },
    excludedTrendIds
  );

  return {
    checkedAt: new Date().toISOString(),
    findings,
    queriesExecuted: 4,
  };
}
