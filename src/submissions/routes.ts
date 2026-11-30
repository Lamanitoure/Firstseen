import express, { type Request, type Response } from "express";
import { ModerationAuthManager } from "./moderationAuth";
import { createSlidingWindowLimiter } from "./rateLimit";
import { SubmissionService, SubmissionServiceError } from "./service";
import { verifyHumanSubmission } from "./turnstile";
import type { ContributionMode, UrlCheckResult } from "./types";
import { probeUrlReachability } from "./urlProber";

function resolveClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

function parseMode(raw: unknown): ContributionMode {
  if (raw === "correction" || raw === "earlier_trace") return raw;
  return "new";
}

export function createSubmissionsRouter(options: {
  service: SubmissionService;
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
  const authLimiter = createSlidingWindowLimiter({
    windowMs: 15 * 60_000,
    maxRequests: 20,
  });

  const siteKey = options.turnstileSiteKey?.trim() || null;
  const secretKey = options.turnstileSecretKey?.trim() || undefined;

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

    const result = await probeUrlReachability(rawUrl);
    res.json(result);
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
      const mode = parseMode(req.body?.mode);
      const result = await options.service.createSubmission({
        mode,
        targetTrendId:
          typeof req.body?.targetTrendId === "string"
            ? req.body.targetTrendId
            : undefined,
        candidate: req.body?.candidate,
        contributorNote:
          typeof req.body?.contributorNote === "string"
            ? req.body.contributorNote
            : undefined,
        urlChecks: Array.isArray(req.body?.urlChecks)
          ? (req.body.urlChecks as UrlCheckResult[])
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

  router.get("/moderation/status", (_req: Request, res: Response) => {
    res.json(options.auth.getStatus());
  });

  router.post("/moderation/setup", (req: Request, res: Response) => {
    const ip = resolveClientIp(req);
    const limit = authLimiter.check(ip);
    if (!limit.allowed) {
      res.status(429).json({ error: "Too many attempts." });
      return;
    }

    const passcode =
      typeof req.body?.passcode === "string" ? req.body.passcode : "";
    const claimed = options.auth.claimInitialPasscode(passcode);
    if (!claimed.ok) {
      const status = claimed.error === "already_configured" ? 409 : 400;
      res.status(status).json({ error: claimed.error });
      return;
    }

    const token = options.auth.issueToken();
    res.status(201).json({ token });
  });

  router.post("/moderation/login", (req: Request, res: Response) => {
    const ip = resolveClientIp(req);
    const limit = authLimiter.check(ip);
    if (!limit.allowed) {
      res.status(429).json({ error: "Too many login attempts." });
      return;
    }

    const passcode =
      typeof req.body?.passcode === "string" ? req.body.passcode : "";
    if (!options.auth.verifyPasscode(passcode)) {
      res.status(401).json({ error: "Invalid passcode." });
      return;
    }

    const token = options.auth.issueToken();
    res.json({ token });
  });

  const requireModerationAuth = (
    req: Request,
    res: Response,
    next: express.NextFunction
  ) => {
    if (!options.auth.verifyBearerToken(req.headers.authorization)) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    next();
  };

  router.get(
    "/moderation/submissions",
    requireModerationAuth,
    async (_req: Request, res: Response) => {
      try {
        const items = await options.service.listModerationItems();
        res.json({ items });
      } catch {
        res.status(500).json({ error: "Failed to load moderation queue." });
      }
    }
  );

  router.post(
    "/moderation/submissions/:id/approve",
    requireModerationAuth,
    async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const note =
          typeof req.body?.reviewNote === "string" ? req.body.reviewNote : undefined;
        const updated = await options.service.approveSubmission(id, note);
        res.json({ item: updated });
      } catch (err) {
        if (err instanceof SubmissionServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: "Failed to approve submission." });
      }
    }
  );

  router.post(
    "/moderation/submissions/:id/reject",
    requireModerationAuth,
    async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const note =
          typeof req.body?.reviewNote === "string" ? req.body.reviewNote : undefined;
        const updated = await options.service.rejectSubmission(id, note);
        res.json({ item: updated });
      } catch (err) {
        if (err instanceof SubmissionServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: "Failed to reject submission." });
      }
    }
  );

  return router;
}
