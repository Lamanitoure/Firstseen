import type { PlatformConfig } from "../../schema/config.schema";
import { runReadOnlyCypher } from "./relateRuntime";
import {
  buildDraftCrossCheckQueries,
  evaluateCrossCheckResponses,
  type DraftCrossCheckInput,
  type DraftCrossCheckReport,
  type RelateContentUrlRow,
  type RelateCreatorRow,
  type RelateMotifRow,
  type RelateTrendDateRow,
} from "./relateCrossCheckPure";

export type {
  CrossCheckSeverity,
  DraftCrossCheckFinding,
  DraftCrossCheckInput,
  DraftCrossCheckReport,
} from "./relateCrossCheckPure";
export {
  buildDraftCrossCheckQueries,
  evaluateCrossCheckResponses,
} from "./relateCrossCheckPure";

export async function runDraftCrossCheckInRelate(
  draft: DraftCrossCheckInput,
  platforms: PlatformConfig[],
  excludedTrendIds?: Set<string>
): Promise<DraftCrossCheckReport> {
  const queries = buildDraftCrossCheckQueries();

  const [urlRes, creatorRes, motifRes, dateRes] = await Promise.all([
    runReadOnlyCypher<RelateContentUrlRow & Record<string, unknown>>(
      queries.urlsCypher
    ),
    runReadOnlyCypher<RelateCreatorRow & Record<string, unknown>>(
      queries.creatorsCypher
    ),
    runReadOnlyCypher<RelateMotifRow & Record<string, unknown>>(
      queries.motifsCypher
    ),
    runReadOnlyCypher<RelateTrendDateRow & Record<string, unknown>>(
      queries.datesCypher
    ),
  ]);

  const findings = evaluateCrossCheckResponses(
    draft,
    platforms,
    {
      urlRows: urlRes.rows,
      creatorRows: creatorRes.rows,
      motifRows: motifRes.rows,
      dateRows: dateRes.rows,
    },
    excludedTrendIds
  );

  return {
    checkedAt: new Date().toISOString().slice(11, 19),
    findings,
    queriesExecuted: 4,
  };
}
