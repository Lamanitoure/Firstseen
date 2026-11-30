import type { PlatformConfig } from "../../schema/config.schema";
import { normalizeUrl } from "../../core/normalize";

export interface DraftCrossCheckInput {
  trendId: string;
  motifs: string[];
  creators: Array<{ id: string; display: string; ref?: string }>;
  contents: Array<{
    id: string;
    platform: string;
    account: string;
    published: string;
    url: string;
  }>;
}

export interface RelateContentUrlRow {
  url: string;
  step_id: string;
  trend_id: string;
  trend_name: string;
}

export interface RelateCreatorRow {
  creator_uid: string;
  display: string;
  global_ref: string;
  accounts: string[];
  trend_ids: string[];
}

export interface RelateMotifRow {
  motif_id: string;
  trend_ids: string[];
}

export interface RelateTrendDateRow {
  trend_id: string;
  earliest_published: string;
}

export interface DraftCrossCheckQuerySet {
  urlsCypher: string;
  creatorsCypher: string;
  motifsCypher: string;
  datesCypher: string;
}

export type CrossCheckSeverity = "conflict" | "match" | "connection";

export interface DraftCrossCheckFinding {
  id: string;
  kind:
    | "duplicate_trend_id"
    | "duplicate_url"
    | "creator_match"
    | "account_match"
    | "shared_motif"
    | "earlier_trace";
  severity: CrossCheckSeverity;
  trendIds: string[];
  stepId?: string;
  creatorLocalId?: string;
  suggestedRef?: string;
  detail: string;
}

export interface DraftCrossCheckReport {
  checkedAt: string;
  findings: DraftCrossCheckFinding[];
  queriesExecuted: number;
}

export function buildDraftCrossCheckQueries(): DraftCrossCheckQuerySet {
  return {
    urlsCypher: [
      "MATCH (c:Content)-[:PART_OF]->(t:Trend)",
      "WHERE c.url <> \"\"",
      "RETURN c.url AS url, c.id AS step_id, t.id AS trend_id, t.name_original AS trend_name",
    ].join("\n"),
    creatorsCypher: [
      "MATCH (cr:Creator)<-[:BELONGS_TO]-(a:Account)<-[:POSTED_BY]-(:Content)-[:PART_OF]->(t:Trend)",
      "RETURN cr.uid AS creator_uid, cr.display AS display, cr.global_ref AS global_ref, collect(DISTINCT a.uid) AS accounts, collect(DISTINCT t.id) AS trend_ids",
    ].join("\n"),
    motifsCypher: [
      "MATCH (t:Trend)-[:USES_MOTIF]->(m:Motif)",
      "RETURN m.id AS motif_id, collect(DISTINCT t.id) AS trend_ids",
    ].join("\n"),
    datesCypher: [
      "MATCH (c:Content)-[:PART_OF]->(t:Trend)",
      "RETURN t.id AS trend_id, min(c.published) AS earliest_published",
    ].join("\n"),
  };
}

function toCreatorRefSlug(display: string): string {
  const slug = display
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug ? `creator:${slug}` : "";
}

export function evaluateCrossCheckResponses(
  draft: DraftCrossCheckInput,
  platforms: PlatformConfig[],
  data: {
    urlRows: RelateContentUrlRow[];
    creatorRows: RelateCreatorRow[];
    motifRows: RelateMotifRow[];
    dateRows: RelateTrendDateRow[];
  },
  excludedTrendIds?: Set<string>
): DraftCrossCheckFinding[] {
  const findings: DraftCrossCheckFinding[] = [];
  const isExcluded = (tid: string) => Boolean(excludedTrendIds?.has(tid));

  const cleanTrendId = draft.trendId.trim();
  const earliestDateByTrend = new Map<string, string>();
  for (const row of data.dateRows) {
    const tid = String(row.trend_id);
    if (isExcluded(tid)) continue;
    earliestDateByTrend.set(tid, String(row.earliest_published));
  }

  if (cleanTrendId && earliestDateByTrend.has(cleanTrendId)) {
    findings.push({
      id: `dup-id-${cleanTrendId}`,
      kind: "duplicate_trend_id",
      severity: "conflict",
      trendIds: [cleanTrendId],
      detail: cleanTrendId,
    });
  }

  // 1. Canonical URL collision check (V18 across archive)
  const archiveUrlMap = new Map<string, { trendId: string; stepId: string }>();
  for (const row of data.urlRows) {
    const tid = String(row.trend_id);
    if (isExcluded(tid)) continue;
    const canon = normalizeUrl(String(row.url), platforms);
    if (canon && !archiveUrlMap.has(canon)) {
      archiveUrlMap.set(canon, { trendId: tid, stepId: String(row.step_id) });
    }
  }

  const seenUrlCollisions = new Set<string>();
  for (const step of draft.contents) {
    const canon = normalizeUrl(step.url, platforms);
    if (!canon) continue;
    const existing = archiveUrlMap.get(canon);
    if (existing && existing.trendId !== cleanTrendId) {
      const key = `${step.id}:${canon}`;
      if (!seenUrlCollisions.has(key)) {
        seenUrlCollisions.add(key);
        findings.push({
          id: `dup-url-${key}`,
          kind: "duplicate_url",
          severity: "conflict",
          trendIds: [existing.trendId],
          stepId: step.id,
          detail: canon,
        });
      }
    }
  }

  // 2. Creator & Account cross-trend matches
  const draftAccounts = new Set(
    draft.contents
      .filter((c) => c.platform && c.account.trim())
      .map((c) => `${c.platform}:${c.account.trim().toLowerCase()}`)
  );

  for (const row of data.creatorRows) {
    const trendIds = (Array.isArray(row.trend_ids) ? row.trend_ids.map(String) : []).filter(
      (tid) => !isExcluded(tid) && tid !== cleanTrendId
    );
    if (trendIds.length === 0) continue;

    const rowDisplay = String(row.display);
    const rowRef = String(row.global_ref ?? "");
    const rowAccounts = Array.isArray(row.accounts)
      ? row.accounts.map((a) => String(a).toLowerCase())
      : [];

    const matchedCreator = draft.creators.find((dc) => {
      const refMatch = Boolean(dc.ref?.trim() && rowRef && dc.ref.trim() === rowRef);
      const nameMatch = Boolean(
        dc.display.trim() && dc.display.trim().toLowerCase() === rowDisplay.toLowerCase()
      );
      return refMatch || nameMatch;
    });

    const matchedAccounts = rowAccounts.filter((acc) => draftAccounts.has(acc));
    const suggestedRef = rowRef || toCreatorRefSlug(rowDisplay);

    if (matchedCreator) {
      findings.push({
        id: `creator-${row.creator_uid}`,
        kind: "creator_match",
        severity: "match",
        trendIds: Array.from(new Set(trendIds)).sort(),
        creatorLocalId: matchedCreator.id,
        ...(suggestedRef && matchedCreator.ref?.trim() !== suggestedRef
          ? { suggestedRef }
          : {}),
        detail: rowDisplay,
      });
    } else if (matchedAccounts.length > 0) {
      findings.push({
        id: `account-${matchedAccounts[0]}`,
        kind: "account_match",
        severity: "match",
        trendIds: Array.from(new Set(trendIds)).sort(),
        ...(suggestedRef ? { suggestedRef } : {}),
        detail: matchedAccounts[0],
      });
    }
  }

  // 3. Shared motifs -> live cross-trend connections
  const motifMap = new Map<string, string[]>();
  for (const row of data.motifRows) {
    const trendIds = (Array.isArray(row.trend_ids) ? row.trend_ids.map(String) : []).filter(
      (tid) => !isExcluded(tid) && tid !== cleanTrendId
    );
    if (trendIds.length > 0) {
      motifMap.set(String(row.motif_id), Array.from(new Set(trendIds)).sort());
    }
  }

  for (const motif of draft.motifs) {
    const connectedTrends = motifMap.get(motif.trim());
    if (connectedTrends && connectedTrends.length > 0) {
      findings.push({
        id: `motif-${motif.trim()}`,
        kind: "shared_motif",
        severity: "connection",
        trendIds: connectedTrends,
        detail: motif.trim(),
      });
    }
  }

  // 4. Earlier-date notice against directly matched creator/trend records
  const draftDates = draft.contents
    .map((c) => c.published.trim())
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const draftEarliest = draftDates[0];

  if (draftEarliest && cleanTrendId && earliestDateByTrend.has(cleanTrendId)) {
    const existingEarliest = earliestDateByTrend.get(cleanTrendId)!;
    if (draftEarliest < existingEarliest) {
      findings.push({
        id: `earlier-${cleanTrendId}`,
        kind: "earlier_trace",
        severity: "conflict",
        trendIds: [cleanTrendId],
        detail: `${draftEarliest} < ${existingEarliest}`,
      });
    }
  }

  const severityOrder: Record<CrossCheckSeverity, number> = {
    conflict: 0,
    match: 1,
    connection: 2,
  };
  return findings.sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  );
}
