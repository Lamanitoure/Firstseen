import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../core/config";
import { createRelateDb, initRelateFromBytes, type RelateDb } from "./relate";

let nodeWasmLoaded = false;

export function initRelateNode(): void {
  if (nodeWasmLoaded) return;
  const wasmPath = path.join(
    ROOT,
    "node_modules",
    "@relate",
    "relate-wasm",
    "relate_bg.wasm"
  );
  const bytes = fs.readFileSync(wasmPath);
  initRelateFromBytes(bytes);
  nodeWasmLoaded = true;
}

export function createNodeRelateDb(readOnly = false): RelateDb {
  initRelateNode();
  return createRelateDb(readOnly);
}

export function loadCypherRule(ruleName: string): string {
  const rulePath = path.join(ROOT, "rules", `${ruleName}.cypher`);
  return fs.readFileSync(rulePath, "utf-8");
}
