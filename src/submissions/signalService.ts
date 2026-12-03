import crypto from "node:crypto";
import { pickOriginalText } from "../core/iso";
import { normalizeUrl } from "../core/normalize";
import type { AppConfig, PlatformConfig } from "../schema/config.schema";
import type { RemoteSignalGateway, SignalRepository } from "./repositories";
import type { ArchiveRuntimeController } from "./service";
import { SignalInputSchema } from "./signalSchema";
import type {
  SignalCreateResult,
  SignalRecord,
  SubmissionOrigin,
  UrlCheckResult,
} from "./types";
import { probeUrlReachability } from "./urlProber";
import {
  createTrackingAccessToken,
  hashTrackingAccessToken,
  matchesTrackingAccessToken,
} from "./trackingAccess";

export class SignalServiceError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function generateSignalId(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SIG-${year}-${suffix}`;
}

export function detectPlatformFromUrl(
  rawUrl: string,
  platforms: PlatformConfig[]
): string {
  try {
    const bareHost = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
    const match = platforms.find((p) =>
      p.hosts.some((candidate) => {
        const clean = candidate.toLowerCase().replace(/^www\./, "");
        return bareHost === clean || bareHost.endsWith(`.${clean}`);
      })
    );
    return match?.id ?? "web";
  } catch {
    return "web";
  }
}

export class SignalService {
  private readonly config: AppConfig;
  private readonly runtime: ArchiveRuntimeController;
  private readonly repository: SignalRepository;
  private readonly remote: RemoteSignalGateway | null;
  private readonly probeFn: (url: string) => Promise<UrlCheckResult>;

  constructor(options: {
    config: AppConfig;
    runtime: ArchiveRuntimeController;
    repository: SignalRepository;
    remote?: RemoteSignalGateway | null;
    probeFn?: (url: string) => Promise<UrlCheckResult>;
  }) {
    this.config = options.config;
    this.runtime = options.runtime;
    this.repository = options.repository;
    this.remote = options.remote ?? null;
    this.probeFn = options.probeFn ?? ((u) => probeUrlReachability(u));
  }

  async createSignal(rawInput: unknown, urlCheckOverride?: UrlCheckResult): Promise<SignalCreateResult> {
    const parsed = SignalInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new SignalServiceError(
        "Signal payload failed validation.",
        400,
        parsed.error.issues
      );
    }

    const input = parsed.data;
    const trends = this.runtime.getTrends();
    const targetTrendId = input.targetTrendId?.trim() || undefined;

    if (input.mode === "earlier_trace" && targetTrendId) {
      const exists = trends.some((t) => t.id === targetTrendId);
      if (!exists) {
        throw new SignalServiceError(
          `Target trend "${targetTrendId}" was not found in the archive.`,
          404
        );
      }
    }

    const canonicalUrl = normalizeUrl(input.evidenceUrl, this.config.platforms);
    if (!canonicalUrl) {
      throw new SignalServiceError("Evidence URL is not valid.", 400);
    }

    const matchedTrendIds = new Set<string>();
    if (targetTrendId) {
      matchedTrendIds.add(targetTrendId);
    }
    for (const trend of trends) {
      for (const content of trend.contents) {
        const canon = normalizeUrl(content.url, this.config.platforms);
        if (canon && canon === canonicalUrl) {
          matchedTrendIds.add(trend.id);
        }
      }
    }

    const urlCheck = urlCheckOverride ?? (await this.probeFn(input.evidenceUrl));
    const platform = detectPlatformFromUrl(input.evidenceUrl, this.config.platforms);
    const origin: SubmissionOrigin = input.origin ?? "human";
    const locale = input.locale?.trim() || this.config.default_locale;

    let derivedTitle = input.trendTitle?.trim() ?? "";
    if (!derivedTitle && targetTrendId) {
      const target = trends.find((t) => t.id === targetTrendId);
      derivedTitle = target
        ? pickOriginalText(target.names, target.name_origin_locale)
        : targetTrendId;
    }
    if (!derivedTitle) {
      derivedTitle = new URL(input.evidenceUrl).hostname.replace(/^www\./, "");
    }

    let trackingId = generateSignalId();
    while (await this.repository.getById(trackingId)) {
      trackingId = generateSignalId();
    }

    const trackingAccessToken = createTrackingAccessToken();
    const baseRecord: SignalRecord = {
      id: trackingId,
      mode: input.mode,
      ...(targetTrendId ? { targetTrendId } : {}),
      trendTitle: derivedTitle,
      evidenceUrl: input.evidenceUrl,
      canonicalUrl,
      platform,
      ...(input.publishedApprox?.trim()
        ? { publishedApprox: input.publishedApprox.trim() }
        : {}),
      ...(input.country?.trim() ? { country: input.country.trim().toUpperCase() } : {}),
      note: input.note.trim(),
      locale,
      origin,
      ...(input.agentName?.trim() ? { agentName: input.agentName.trim() } : {}),
      urlCheck,
      matchedTrendIds: Array.from(matchedTrendIds).sort(),
      status: "pending",
      provider: this.remote ? "github" : "local",
      accessTokenHash: hashTrackingAccessToken(trackingAccessToken),
      createdAt: new Date().toISOString(),
    };

    if (this.remote) {
      const issue = await this.remote.createSignalIssue(baseRecord);
      baseRecord.issueNumber = issue.issueNumber;
      baseRecord.issueUrl = issue.issueUrl;
    }

    await this.repository.save(baseRecord);

    return {
      trackingId,
      provider: baseRecord.provider,
      status: baseRecord.status,
      origin: baseRecord.origin,
      matchedTrendIds: baseRecord.matchedTrendIds,
      urlCheck: baseRecord.urlCheck,
      trackingAccessToken,
    };
  }

  async getPublicStatus(id: string, accessToken: string) {
    const signal = await this.repository.getById(id);
    if (!signal || !matchesTrackingAccessToken(accessToken, signal.accessTokenHash)) {
      throw new SignalServiceError("Signal not found", 404);
    }
    return {
      trackingId: signal.id,
      status: signal.status,
      createdAt: signal.createdAt,
      ...(signal.promotedTrendId ? { promotedTrendId: signal.promotedTrendId } : {}),
    };
  }

  async listSignals(): Promise<SignalRecord[]> {
    const localItems = await this.repository.list();
    if (!this.remote) {
      return localItems;
    }
    try {
      const openIssues = await this.remote.listOpenSignalIssues();
      const knownIssues = new Set(
        localItems
          .map((item) => item.issueNumber)
          .filter((n): n is number => typeof n === "number")
      );
      const merged = [...localItems];
      for (const issueItem of openIssues) {
        if (issueItem.issueNumber && !knownIssues.has(issueItem.issueNumber)) {
          merged.push(issueItem);
        }
      }
      return merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return localItems;
    }
  }

  async getSignalById(id: string): Promise<SignalRecord | null> {
    return this.repository.getById(id);
  }

  async rejectSignal(id: string, reviewNote?: string): Promise<SignalRecord> {
    const existing = await this.repository.getById(id);
    if (!existing) {
      throw new SignalServiceError("Signal not found", 404);
    }
    if (existing.status !== "pending") {
      throw new SignalServiceError("Signal already reviewed", 409);
    }
    if (this.remote && existing.issueNumber) {
      await this.remote.closeSignalIssue(existing.issueNumber, reviewNote);
    }
    const updated = await this.repository.updateStatus(id, {
      status: "rejected",
      reviewNote,
    });
    return updated!;
  }

  async markPromoted(
    id: string,
    info: { submissionId: string; trendId: string; reviewNote?: string }
  ): Promise<SignalRecord | null> {
    const existing = await this.repository.getById(id);
    if (!existing) return null;
    if (this.remote && existing.issueNumber && existing.status === "pending") {
      await this.remote
        .closeSignalIssue(
          existing.issueNumber,
          `Promoted to trend \`${info.trendId}\` via submission \`${info.submissionId}\`.`
        )
        .catch(() => undefined);
    }
    return this.repository.updateStatus(id, {
      status: "promoted",
      promotedSubmissionId: info.submissionId,
      promotedTrendId: info.trendId,
      reviewNote: info.reviewNote,
    });
  }
}
