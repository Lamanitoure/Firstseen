import wasmUrl from "@relate/relate-wasm/relate_bg.wasm?url";
import {
  createRelateDb,
  executeCypher,
  executeStatements,
  initRelateBrowser,
  type CypherEnvelope,
  type CypherStatement,
  type RelateDb,
} from "../../graph/relate";
import type { RuleManifestEntry, RuleManifestPayload } from "../../graph/queries";

export type GlobalNodeKind =
  | "Trend"
  | "Motif"
  | "Creator"
  | "Country"
  | "Platform"
  | "Claim";

export interface GlobalGraphNode {
  key: string;
  kind: GlobalNodeKind;
  entityId: string;
  label: string;
  meta?: string;
  trendIds: string[];
}

export interface GlobalGraphEdge {
  key: string;
  from: string;
  to: string;
  label: string;
}

export interface GlobalGraphSnapshot {
  nodes: GlobalGraphNode[];
  edges: GlobalGraphEdge[];
}

const WRITE_KEYWORD_RE = /\b(CREATE|DELETE|DETACH|SET|REMOVE|MERGE|DROP)\b/i;

function stripQuotedLiterals(cypher: string): string {
  return cypher
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

export function isReadOnlyCypher(cypher: string): boolean {
  return !WRITE_KEYWORD_RE.test(stripQuotedLiterals(cypher));
}

interface RelateSingletonState {
  db: RelateDb;
  manifest: RuleManifestPayload;
}

let bootPromise: Promise<RelateSingletonState> | null = null;

async function bootRelateRuntime(): Promise<RelateSingletonState> {
  await initRelateBrowser(wasmUrl);
  const [seedRes, rulesRes] = await Promise.all([
    fetch("/data/cypher-seed.json"),
    fetch("/data/rules.json"),
  ]);

  if (!seedRes.ok) {
    throw new Error(`Unable to load graph seed (${seedRes.status})`);
  }
  if (!rulesRes.ok) {
    throw new Error(`Unable to load rules manifest (${rulesRes.status})`);
  }

  const [statements, manifest] = (await Promise.all([
    seedRes.json(),
    rulesRes.json(),
  ])) as [CypherStatement[], RuleManifestPayload];

  const db = createRelateDb(false);
  executeStatements(db, statements);
  return { db, manifest };
}

export function getRelateRuntime(): Promise<RelateSingletonState> {
  if (!bootPromise) {
    bootPromise = bootRelateRuntime().catch((err) => {
      bootPromise = null;
      throw err;
    });
  }
  return bootPromise;
}

export async function getRuleManifest(): Promise<RuleManifestPayload> {
  const { manifest } = await getRelateRuntime();
  return manifest;
}

export function findRuleById(
  manifest: RuleManifestPayload | null,
  id: RuleManifestEntry["id"]
): RuleManifestEntry | undefined {
  return manifest?.rules.find((r) => r.id === id);
}

export async function runReadOnlyCypher<
  T extends Record<string, unknown> = Record<string, unknown>,
>(query: string, params?: Record<string, unknown>): Promise<CypherEnvelope<T>> {
  if (!isReadOnlyCypher(query)) {
    throw new Error("READ_ONLY_CYPHER");
  }
  const { db } = await getRelateRuntime();
  return executeCypher<T>(db, query, params);
}

/**
 * Render a rule template into a runnable, literal-substituted openCypher string
 * for interactive inspection in CypherExplorer / GlobalGraphExplorer.
 */
export function instantiateCypherRule(
  template: string,
  params: Record<string, string>
): string {
  let rendered = template;
  const entries = Object.entries(params).sort((a, b) => b[0].length - a[0].length);
  for (const [key, value] of entries) {
    rendered = rendered.replaceAll(`$${key}`, JSON.stringify(value));
  }
  return rendered;
}

export async function queryGlobalGraphSnapshot(): Promise<GlobalGraphSnapshot> {
  const { db } = await getRelateRuntime();
  const nodeMap = new Map<string, GlobalGraphNode>();
  const edgeMap = new Map<string, GlobalGraphEdge>();

  const ensureNode = (
    key: string,
    kind: GlobalNodeKind,
    entityId: string,
    label: string,
    trendId: string,
    meta?: string
  ) => {
    const existing = nodeMap.get(key);
    if (existing) {
      if (trendId && !existing.trendIds.includes(trendId)) {
        existing.trendIds.push(trendId);
      }
      return;
    }
    nodeMap.set(key, {
      key,
      kind,
      entityId,
      label,
      ...(meta ? { meta } : {}),
      trendIds: trendId ? [trendId] : [],
    });
  };

  const ensureEdge = (from: string, to: string, label: string) => {
    const key = `${from}|${label}|${to}`;
    if (!edgeMap.has(key)) {
      edgeMap.set(key, { key, from, to, label });
    }
  };

  const trendsRes = executeCypher<{
    id: string;
    kind: string;
    name_original: string;
  }>(db, "MATCH (t:Trend) RETURN t.id AS id, t.kind AS kind, t.name_original AS name_original ORDER BY t.id ASC");

  for (const row of trendsRes.rows) {
    const tid = String(row.id);
    ensureNode(`Trend:${tid}`, "Trend", tid, String(row.name_original || tid), tid, String(row.kind));
  }

  const motifRes = executeCypher<{ trend_id: string; motif_id: string }>(
    db,
    "MATCH (t:Trend)-[:USES_MOTIF]->(m:Motif) RETURN t.id AS trend_id, m.id AS motif_id"
  );
  for (const row of motifRes.rows) {
    const tid = String(row.trend_id);
    const mid = String(row.motif_id);
    const mKey = `Motif:${mid}`;
    ensureNode(mKey, "Motif", mid, mid, tid);
    ensureEdge(`Trend:${tid}`, mKey, "USES_MOTIF");
  }

  const creatorRes = executeCypher<{
    trend_id: string;
    creator_uid: string;
    creator_display: string;
    global_ref: string;
  }>(
    db,
    "MATCH (t:Trend)<-[:PART_OF]-(:Content)-[:POSTED_BY]->(:Account)-[:BELONGS_TO]->(cr:Creator) RETURN DISTINCT t.id AS trend_id, cr.uid AS creator_uid, cr.display AS creator_display, cr.global_ref AS global_ref"
  );
  for (const row of creatorRes.rows) {
    const tid = String(row.trend_id);
    const uid = String(row.creator_uid);
    const cKey = `Creator:${uid}`;
    ensureNode(
      cKey,
      "Creator",
      uid,
      String(row.creator_display || uid),
      tid,
      row.global_ref ? String(row.global_ref) : undefined
    );
    ensureEdge(cKey, `Trend:${tid}`, "BELONGS_TO");
  }

  const platformRes = executeCypher<{
    trend_id: string;
    platform_id: string;
    platform_name: string;
  }>(
    db,
    "MATCH (t:Trend)<-[:PART_OF]-(:Content)-[:POSTED_ON]->(p:Platform) RETURN DISTINCT t.id AS trend_id, p.id AS platform_id, p.name AS platform_name"
  );
  for (const row of platformRes.rows) {
    const tid = String(row.trend_id);
    const pid = String(row.platform_id);
    const pKey = `Platform:${pid}`;
    ensureNode(pKey, "Platform", pid, String(row.platform_name || pid), tid);
    ensureEdge(`Trend:${tid}`, pKey, "POSTED_ON");
  }

  const countryRes = executeCypher<{ trend_id: string; country_code: string }>(
    db,
    "MATCH (t:Trend)<-[:PART_OF]-(:Content)-[:DOCUMENTED_IN]->(co:Country) RETURN DISTINCT t.id AS trend_id, co.code AS country_code"
  );
  for (const row of countryRes.rows) {
    const tid = String(row.trend_id);
    const code = String(row.country_code);
    const coKey = `Country:${code}`;
    ensureNode(coKey, "Country", code, code, tid);
    ensureEdge(`Trend:${tid}`, coKey, "DOCUMENTED_IN");
  }

  const claimRes = executeCypher<{
    trend_id: string;
    claim_uid: string;
    claim_id: string;
    certainty: string;
  }>(
    db,
    "MATCH (k:Claim)-[:ABOUT]->(t:Trend) RETURN t.id AS trend_id, k.uid AS claim_uid, k.id AS claim_id, k.certainty AS certainty"
  );
  for (const row of claimRes.rows) {
    const tid = String(row.trend_id);
    const uid = String(row.claim_uid);
    const kKey = `Claim:${uid}`;
    ensureNode(kKey, "Claim", uid, `${tid}:${String(row.claim_id)}`, tid, String(row.certainty));
    ensureEdge(kKey, `Trend:${tid}`, "ABOUT");
  }

  return {
    nodes: Array.from(nodeMap.values()),
    edges: Array.from(edgeMap.values()),
  };
}
