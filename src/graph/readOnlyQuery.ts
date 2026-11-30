export class ReadOnlyCypherError extends Error {}

const FORBIDDEN_CYPHER = /\b(?:CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|ALTER|CALL|LOAD\s+CSV|FOREACH|UNWIND)\b/i;
const READ_QUERY_START = /^(?:MATCH|OPTIONAL\s+MATCH)\b/i;
const RETURN_CLAUSE = /\bRETURN\b/i;
const TRAILING_LIMIT = /\bLIMIT\s+(\d+)\s*$/i;

/**
 * Keeps the agent-facing Cypher escape hatch inspectable and bounded. Relate
 * remains the executor; this guard only excludes mutation/procedure syntax.
 */
export function validateReadOnlyCypher(query: string, maxRows = 100): string {
  const normalized = query.trim();
  if (!normalized) throw new ReadOnlyCypherError("Cypher query cannot be empty.");
  if (normalized.length > 8_000) {
    throw new ReadOnlyCypherError("Cypher query exceeds the 8,000 character limit.");
  }
  if (normalized.includes(";")) {
    throw new ReadOnlyCypherError("Cypher query must contain exactly one statement.");
  }
  if (!READ_QUERY_START.test(normalized) || !RETURN_CLAUSE.test(normalized)) {
    throw new ReadOnlyCypherError("Only MATCH/OPTIONAL MATCH queries with RETURN are allowed.");
  }
  if (FORBIDDEN_CYPHER.test(normalized)) {
    throw new ReadOnlyCypherError("Cypher query contains a forbidden write or procedure clause.");
  }

  const limit = normalized.match(TRAILING_LIMIT);
  if (!limit) {
    throw new ReadOnlyCypherError(`Cypher query must end with LIMIT 1..${maxRows}.`);
  }
  const count = Number(limit[1]);
  if (!Number.isSafeInteger(count) || count < 1 || count > maxRows) {
    throw new ReadOnlyCypherError(`Cypher LIMIT must be between 1 and ${maxRows}.`);
  }
  return normalized;
}

export interface ArchiveGraphSchema {
  labels: Record<string, readonly string[]>;
  relationships: readonly string[];
}

/** The Relate projection contract; kept next to its query guard for MCP use. */
export const ARCHIVE_GRAPH_SCHEMA: ArchiveGraphSchema = {
  labels: {
    Trend: ["id", "kind", "name_original"],
    Content: [
      "uid",
      "id",
      "title_default",
      "published",
      "date_precision",
      "certainty",
      "certainty_rank",
      "availability",
      "url",
      "archive_url",
    ],
    Creator: ["uid", "id", "display", "global_ref"],
    Account: ["uid", "platform", "handle"],
    Platform: ["id", "name"],
    Country: ["code"],
    Motif: ["id"],
    Claim: ["uid", "id", "certainty", "text_default"],
  },
  relationships: [
    "(:Content)-[:PART_OF]->(:Trend)",
    "(:Trend)-[:USES_MOTIF]->(:Motif)",
    "(:Content)-[:POSTED_ON]->(:Platform)",
    "(:Content)-[:POSTED_BY]->(:Account)",
    "(:Account)-[:BELONGS_TO {identity_source}]->(:Creator)",
    "(:Content)-[:DOCUMENTED_IN {meaning}]->(:Country)",
    "(:Content)-[:DERIVES_FROM {type}]->(:Content)",
    "(:Claim)-[:ABOUT]->(:Trend)",
    "(:Claim)-[:MADE_BY {local_id}]->(:Creator)",
    "(:Claim)-[:CONTRADICTED_BY]->(:Content)",
  ],
};
