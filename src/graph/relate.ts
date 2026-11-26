import initWasm, {
  initSync,
  RelateDb,
  type InitInput,
  type SyncInitInput,
} from "@relate/relate-wasm";

export interface CypherEnvelope<T extends Record<string, unknown> = Record<string, unknown>> {
  columns: string[];
  rows: T[];
  stats: Record<string, number>;
  error: string | null;
}

export interface CypherStatement {
  query: string;
  params?: Record<string, unknown>;
}

let initialized = false;

export async function initRelateBrowser(wasmUrl: InitInput): Promise<void> {
  if (initialized) return;
  await initWasm({ module_or_path: wasmUrl });
  initialized = true;
}

export function initRelateFromBytes(wasmBytes: SyncInitInput): void {
  if (initialized) return;
  initSync({ module: wasmBytes });
  initialized = true;
}

export function createRelateDb(readOnly = false): RelateDb {
  return new RelateDb(readOnly);
}

export function executeCypher<T extends Record<string, unknown> = Record<string, unknown>>(
  db: RelateDb,
  query: string,
  params?: Record<string, unknown>
): CypherEnvelope<T> {
  const paramsJson = params ? JSON.stringify(params) : null;
  const raw = db.execute(query, paramsJson);
  const envelope = JSON.parse(raw) as CypherEnvelope<T>;
  if (envelope.error) {
    throw new Error(`Relate Cypher error: ${envelope.error}\nQuery:\n${query}`);
  }
  return envelope;
}

export function executeStatements(
  db: RelateDb,
  statements: CypherStatement[]
): void {
  for (const stmt of statements) {
    executeCypher(db, stmt.query, stmt.params);
  }
}

export { RelateDb };
