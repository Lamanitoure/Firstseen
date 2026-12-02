import type { ValidationIssue } from "../../../core/validator";
import type { AppConfig } from "../../types";
import { t, tf } from "../../utils/i18nFormat";
import type { ContentDraft, HumanDiagnostic, WizardStep } from "./draftTypes";

export function collectMultiAccountCreatorIds(
  contents: ReadonlyArray<Pick<ContentDraft, "creator" | "account">>
): Set<string> {
  const accountsByCreator = new Map<string, Set<string>>();
  for (const step of contents) {
    const creatorId = step.creator.trim();
    const account = step.account.trim().toLowerCase();
    if (!creatorId || !account) continue;
    let accounts = accountsByCreator.get(creatorId);
    if (!accounts) {
      accounts = new Set<string>();
      accountsByCreator.set(creatorId, accounts);
    }
    accounts.add(account);
  }
  const multi = new Set<string>();
  for (const [creatorId, accounts] of accountsByCreator) {
    if (accounts.size > 1) {
      multi.add(creatorId);
    }
  }
  return multi;
}

export function issueStep(path: string): WizardStep {
  if (path.startsWith("claims")) return 3;
  if (path.startsWith("contents")) return 2;
  return 1;
}

export function countIssuesByStep(issues: ValidationIssue[]): Record<WizardStep, number> {
  const counts: Record<WizardStep, number> = { 1: 0, 2: 0, 3: 0 };
  for (const issue of issues) counts[issueStep(issue.path)] += 1;
  return counts;
}

function stepNumber(path: string): number | null {
  const match = path.match(/contents\.(\d+)/) ?? path.match(/contents\[(\d+)\]/);
  if (!match) return null;
  const index = Number.parseInt(match[1], 10);
  return Number.isFinite(index) ? index + 1 : null;
}

export function mapIssueToPlainMessage(issue: ValidationIssue, config: AppConfig, strings: Record<string, string>): string {
  const path = issue.path;
  const number = stepNumber(path);
  const prefix = number ? `${t(strings, "contribute.human_step_prefix", "Step")} ${number}: ` : "";
  if (path.startsWith("names")) return t(strings, "contribute.human_err_trend_name");
  if (path.startsWith("summary")) return t(strings, "contribute.human_err_summary");
  if (path.includes("creators") && path.includes("display")) return t(strings, "contribute.human_err_creator_name");
  if (issue.code === "V16") return t(strings, "contribute.human_err_identity_source");
  if (path.includes(".title")) return `${prefix}${t(strings, "contribute.human_err_step_title")}`;
  if (path.includes(".account")) return `${prefix}${t(strings, "contribute.human_err_account")}`;
  if (path.includes(".published")) return `${prefix}${t(strings, "contribute.human_err_published")}`;
  if (path.includes("sources") && path.includes(".url")) return `${prefix}${t(strings, "contribute.human_err_source_url")}`;
  if (path.includes("sources") && path.includes(".retrieved")) return `${prefix}${t(strings, "contribute.human_err_source_date")}`;
  if (path.endsWith(".url") || path.includes(".url")) return `${prefix}${t(strings, "contribute.human_err_step_url")}`;
  if (path.startsWith("claims") && path.includes(".text")) return t(strings, "contribute.human_err_claim_text");
  if (issue.code === "V12") return tf(strings, "contribute.human_err_date_order", issue.params, issue.message);
  if (issue.code === "V13") return t(strings, "contribute.human_err_cycle");
  if (issue.code === "V18") return tf(strings, "validation.V18", issue.params, issue.message);
  return `${prefix}${tf(strings, `validation.${issue.code}`, { ...issue.params, locale: config.default_locale }, issue.message)}`;
}

export function buildHumanValidationDiagnostics(issues: ValidationIssue[], config: AppConfig, strings: Record<string, string>): HumanDiagnostic[] {
  const seen = new Set<string>();
  const diagnostics: HumanDiagnostic[] = [];
  for (const issue of issues) {
    const step = issueStep(issue.path);
    const message = mapIssueToPlainMessage(issue, config, strings);
    const key = `${step}:${message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    diagnostics.push({ step, code: issue.code, path: issue.path, message });
  }
  return diagnostics;
}
