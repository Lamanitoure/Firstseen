import express, { type Request, type Response } from "express";
import type { AppConfig } from "../schema/config.schema";
import {
  parseContributionMode,
  parseSubmissionOrigin,
  resolveClientIp,
} from "./httpUtils";
import { ModerationAuthManager } from "./moderationAuth";
import { createModerationRoutes } from "./moderationRoutes";
import { createSlidingWindowLimiter } from "./rateLimit";
import {
  ArchiveRuntimeController,
  SubmissionService,
  SubmissionServiceError,
} from "./service";
import { createSignalRoutes } from "./signalRoutes";
import { SignalService } from "./signalService";
import { verifyHumanSubmission } from "./turnstile";
import { fetchPublicMediaPreview } from "./oembedPreview";
import type { UrlCheckResult } from "./types";
import { probeUrlReachability } from "./urlProber";

export function createSubmissionsRouter(options: {
  service: SubmissionService;
  signalService?: SignalService;
  runtime?: ArchiveRuntimeController;
  config?: AppConfig;
  auth: ModerationAuthManager;
  turnstileSiteKey?: string;
  turnstileSecretKey?: string;
}): express.Router {
  const router = express.Router();
  router.use(express.json({ limit: "256kb" }));

  const urlCheckLimiter = createSlidingWindowLimiter({
    windowMs: 60_000,
    maxRequests: 30,
  });
  const submitLimiter = createSlidingWindowLimiter({
    windowMs: 10 * 60_000,
    maxRequests: 8,
  });

  const siteKey = options.turnstileSiteKey?.trim() || null;
  const secretKey = options.turnstileSecretKey?.trim() || undefined;

  const requireModerationAuth: express.RequestHandler = (req, res, next) => {
    if (!options.auth.verifyBearerToken(req.headers.authorization)) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    next();
  };

  router.get("/features", (_req: Request, res: Response) => {
    const mode = options.service.getProviderMode();
    res.json({
      turnstileSiteKey: siteKey && secretKey ? siteKey : null,
      githubConfigured: mode === "github",
      submissionMode: mode,
    });
  });

  router.post("/check-url", async (req: Request, res: Response) => {
    const ip = resolveClientIp(req);
    const limit = urlCheckLimiter.check(ip);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSec));
      res.status(429).json({ error: "Too many link checks. Please wait a moment." });
      return;
    }

    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    if (!rawUrl) {
      res.status(400).json({ error: "Missing url" });
      return;
    }

    const [probeResult, mediaPreview] = await Promise.all([
      probeUrlReachability(rawUrl),
      options.config
        ? fetchPublicMediaPreview(rawUrl, options.config.platforms)
        : Promise.resolve(null),
    ]);
    res.json(mediaPreview ? { ...probeResult, mediaPreview } : probeResult);
  });

  router.post("/submissions", async (req: Request, res: Response) => {
    const ip = resolveClientIp(req);
    const limit = submitLimiter.check(ip);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSec));
      res.status(429).json({ error: "Too many submissions. Please try again later." });
      return;
    }

    const human = await verifyHumanSubmission({
      token:
        typeof req.body?.turnstileToken === "string"
          ? req.body.turnstileToken
          : undefined,
      honeypot:
        typeof req.body?.website === "string" ? req.body.website : undefined,
      remoteIp: ip,
      secretKey,
    });

    if (!human.ok) {
      res.status(400).json({
        error: "Human verification failed.",
        reason: human.reason,
      });
      return;
    }

    try {
      const mode = parseContributionMode(req.body?.mode);
      const origin = parseSubmissionOrigin(req.body?.origin);
      const result = await options.service.createSubmission({
        mode,
        proposal: req.body?.proposal,
        contributorNote:
          typeof req.body?.contributorNote === "string"
            ? req.body.contributorNote
            : undefined,
        urlChecks: Array.isArray(req.body?.urlChecks)
          ? (req.body.urlChecks as UrlCheckResult[])
          : undefined,
        origin,
        agentName:
          typeof req.body?.agentName === "string" ? req.body.agentName : undefined,
        sourceSignalId:
          typeof req.body?.sourceSignalId === "string"
            ? req.body.sourceSignalId
            : undefined,
      });
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof SubmissionServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          ...(err.issues ? { issues: err.issues } : {}),
        });
        return;
      }
      res.status(500).json({ error: "Failed to record submission." });
    }
  });

  router.get("/submissions/:id/status", async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const accessToken = req.header("x-submission-access-token")?.trim() ?? "";
    try {
      res.json(await options.service.getPublicStatus(id, accessToken));
    } catch (err) {
      if (err instanceof SubmissionServiceError) {
        res.status(err.statusCode).json({ error: "Submission not found" });
        return;
      }
      res.status(500).json({ error: "Failed to retrieve submission status." });
    }
  });

  if (options.signalService && options.runtime && options.config) {
    router.use(
      createSignalRoutes({
        signalService: options.signalService,
        runtime: options.runtime,
        config: options.config,
        requireModerationAuth,
        turnstileSecretKey: secretKey,
      })
    );
  }

  router.use(
    createModerationRoutes({
      service: options.service,
      auth: options.auth,
      requireModerationAuth,
    })
  );

  return router;
}
