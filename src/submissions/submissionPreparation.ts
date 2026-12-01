import { dump as dumpYaml } from "js-yaml";
import { normalizeUrl } from "../core/normalize";
import {
  collectPresentLocales,
  validateDraftSubmission,
  type ValidationIssue,
} from "../core/validator";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";
import { buildSubmissionDiffSummary } from "./diffSummary";
import { SubmissionServiceError } from "./errors";
import {
  applyTrendProposal,
  ArchiveProposalCommandSchema,
  ArchiveProposalSchema,
  ProposalConflictError,
  type ArchiveProposal,
} from "./proposal";
import { calculateTrendRevision } from "./trendRevision";
import type {
  ContributionMode,
  SubmissionDiffSummary,
  SubmissionOrigin,
  UrlCheckResult,
} from "./types";

export interface SubmissionCreateInput {
  mode: ContributionMode;
  proposal: unknown;
  contributorNote?: string;
  urlChecks?: UrlCheckResult[];
  origin?: SubmissionOrigin;
  agentName?: string;
  sourceSignalId?: string;
}

export interface PreparedSubmission {
  candidate: Trend;
  proposal: ArchiveProposal;
  yaml: string;
  summary: SubmissionDiffSummary;
  urlChecks: UrlCheckResult[];
  origin: SubmissionOrigin;
  sourceLocale: string;
  missingPivotLocales: string[];
}

export async function prepareSubmission({
  input,
  config,
  currentTrends,
  probeUrl,
}: {
  input: SubmissionCreateInput;
  config: AppConfig;
  currentTrends: Trend[];
  probeUrl: (url: string) => Promise<UrlCheckResult>;
}): Promise<PreparedSubmission> {
  const command = ArchiveProposalCommandSchema.safeParse(input.proposal);
  if (!command.success) {
    throw new SubmissionServiceError(
      "Submitted proposal has an invalid operation contract.",
      400
    );
  }
  const existingTrend =
    currentTrends.find((trend) => trend.id === command.data.targetTrendId) ?? null;

  assertTargetExists(input.mode, command.data.targetTrendId, existingTrend);

  let candidate: Trend;
  try {
    candidate = applyTrendProposal(existingTrend, command.data.operations);
  } catch (error) {
    if (error instanceof ProposalConflictError) {
      throw new SubmissionServiceError(error.message, 409);
    }
    throw error;
  }
  if (candidate.id !== command.data.targetTrendId) {
    throw new SubmissionServiceError(
      "The proposal target must match the trend created or modified by its operations.",
      400
    );
  }

  const validated = validateDraftSubmission(candidate, config);
  if (!validated.valid || !validated.trend) {
    throw new SubmissionServiceError(
      "Proposed operations produce a record that fails schema validation.",
      400,
      validated.issues
    );
  }
  candidate = validated.trend;
  assertNoCrossTrendUrls(candidate, currentTrends, config);

  const proposal = ArchiveProposalSchema.safeParse({
    targetTrendId: candidate.id,
    baseTrendRevision: existingTrend ? calculateTrendRevision(existingTrend) : null,
    operations: command.data.operations,
  });
  if (!proposal.success) {
    throw new SubmissionServiceError("The proposed operations are invalid.", 400);
  }

  const presentLocales = collectPresentLocales(candidate);
  const sourceLocale =
    presentLocales.find((locale) => locale !== config.default_locale) ??
    presentLocales[0] ??
    config.default_locale;
  const summaryLocale = presentLocales.includes(config.default_locale)
    ? config.default_locale
    : sourceLocale;
  const summary = buildSubmissionDiffSummary({
    mode: input.mode,
    candidate,
    existing: existingTrend,
    defaultLocale: summaryLocale,
    contributorNote: input.contributorNote,
  });

  const urlChecks = await resolveUrlChecks(input.urlChecks, candidate, probeUrl);
  return {
    candidate,
    proposal: proposal.data,
    yaml: dumpYaml(candidate, { lineWidth: 100, noRefs: true }),
    summary,
    urlChecks,
    origin: input.origin ?? "human",
    sourceLocale,
    missingPivotLocales: validated.missingPivotLocales,
  };
}

function assertTargetExists(
  mode: ContributionMode,
  targetTrendId: string,
  existingTrend: Trend | null
) {
  if (mode === "new" && existingTrend) {
    throw new SubmissionServiceError(
      `Trend ID "${targetTrendId}" already exists in the archive.`,
      409,
      [
        {
          code: "V04",
          path: "id",
          message: `Duplicate trend id "${targetTrendId}"`,
          params: { id: targetTrendId, entity: "trend" },
        },
      ]
    );
  }
  if ((mode === "correction" || mode === "earlier_trace") && !existingTrend) {
    throw new SubmissionServiceError(
      `Target trend "${targetTrendId}" was not found for update.`,
      404
    );
  }
}

function assertNoCrossTrendUrls(
  candidate: Trend,
  currentTrends: Trend[],
  config: AppConfig
) {
  const issues: ValidationIssue[] = [];
  const existingUrls = new Map<string, string>();
  for (const trend of currentTrends) {
    if (trend.id === candidate.id) continue;
    for (const content of trend.contents) {
      const canonical = normalizeUrl(content.url, config.platforms);
      if (canonical) existingUrls.set(canonical, trend.id);
    }
  }
  for (const content of candidate.contents) {
    const canonical = normalizeUrl(content.url, config.platforms);
    const ownerTrendId = canonical ? existingUrls.get(canonical) : undefined;
    if (!canonical || !ownerTrendId) continue;
    issues.push({
      code: "V18",
      path: `contents.${content.id}.url`,
      message: `Canonical URL "${canonical}" already belongs to trend "${ownerTrendId}"`,
      params: { url: canonical, trendId: ownerTrendId },
    });
  }
  if (issues.length > 0) {
    throw new SubmissionServiceError(
      "Submitted URL already belongs to another documented trend.",
      409,
      issues
    );
  }
}

async function resolveUrlChecks(
  suppliedChecks: UrlCheckResult[] | undefined,
  candidate: Trend,
  probeUrl: (url: string) => Promise<UrlCheckResult>
) {
  const checks = Array.isArray(suppliedChecks) ? suppliedChecks.slice(0, 12) : [];
  if (checks.length > 0) return checks;
  const urls = Array.from(new Set(candidate.contents.map((content) => content.url))).slice(
    0,
    4
  );
  return Promise.all(urls.map((url) => probeUrl(url)));
}
