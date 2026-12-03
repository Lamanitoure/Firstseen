import express, { type Request, type Response } from "express";
import type { AppConfig } from "../schema/config.schema";
import type { DraftCrossCheckInput } from "../web/utils/relateCrossCheckPure";
import { runServerCrossCheck } from "./crossCheck";
import { resolveClientIp } from "./httpUtils";
import { createSlidingWindowLimiter } from "./rateLimit";
import type { ArchiveRuntimeController } from "./service";
import { SignalService, SignalServiceError } from "./signalService";
import { verifyHumanSubmission } from "./turnstile";

export function createSignalRoutes(options: {
  signalService: SignalService;
  runtime: ArchiveRuntimeController;
  config: AppConfig;
  requireModerationAuth: express.RequestHandler;
  turnstileSecretKey?: string;
}): express.Router {
  const router = express.Router();

  const signalLimiter = createSlidingWindowLimiter({
    windowMs: 10 * 60_000,
    maxRequests: 12,
  });
  const crossCheckLimiter = createSlidingWindowLimiter({
    windowMs: 60_000,
    maxRequests: 30,
  });

  router.post("/cross-check", (req: Request, res: Response) => {
    const ip = resolveClientIp(req);
    const limit = crossCheckLimiter.check(ip);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSec));
      res.status(429).json({ error: "Too many archive checks. Please wait a moment." });
      return;
    }

    const body = (req.body ?? {}) as Partial<DraftCrossCheckInput> & {
      excludedTrendIds?: string[];
    };
    const draft: DraftCrossCheckInput = {
      trendId: typeof body.trendId === "string" ? body.trendId : "",
      motifs: Array.isArray(body.motifs)
        ? body.motifs.filter((m): m is string => typeof m === "string")
        : [],
      creators: Array.isArray(body.creators)
        ? body.creators
            .filter((c) => c && typeof c === "object")
            .map((c) => ({
              id: String(c.id ?? ""),
              display: String(c.display ?? ""),
              ...(typeof c.ref === "string" && c.ref.trim() ? { ref: c.ref.trim() } : {}),
            }))
        : [],
      contents: Array.isArray(body.contents)
        ? body.contents
            .filter((c) => c && typeof c === "object")
            .map((c) => ({
              id: String(c.id ?? ""),
              platform: String(c.platform ?? ""),
              account: String(c.account ?? ""),
              published: String(c.published ?? ""),
              url: String(c.url ?? ""),
            }))
        : [],
    };
    const excluded = Array.isArray(body.excludedTrendIds)
      ? new Set(body.excludedTrendIds.filter((id): id is string => typeof id === "string"))
      : undefined;

    const report = runServerCrossCheck(
      options.runtime.getTrends(),
      options.config,
      draft,
      excluded
    );
    res.json(report);
  });

  router.post("/signals", async (req: Request, res: Response) => {
    const ip = resolveClientIp(req);
    const limit = signalLimiter.check(ip);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSec));
      res.status(429).json({ error: "Too many signals. Please try again later." });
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
      secretKey: options.turnstileSecretKey,
    });

    if (!human.ok) {
      res.status(400).json({
        error: "Human verification failed.",
        reason: human.reason,
      });
      return;
    }

    try {
      const result = await options.signalService.createSignal(
        req.body,
        req.body?.urlCheck
      );
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof SignalServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          ...(err.details ? { details: err.details } : {}),
        });
        return;
      }
      res.status(500).json({ error: "Failed to record signal." });
    }
  });

  router.get("/signals/:id/status", async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const accessToken = req.header("x-signal-access-token")?.trim() ?? "";
    try {
      res.json(await options.signalService.getPublicStatus(id, accessToken));
    } catch (err) {
      if (err instanceof SignalServiceError) {
        res.status(err.statusCode).json({ error: "Signal not found" });
        return;
      }
      res.status(500).json({ error: "Failed to retrieve signal status." });
    }
  });

  router.get(
    "/moderation/signals",
    options.requireModerationAuth,
    async (_req: Request, res: Response) => {
      try {
        const items = await options.signalService.listSignals();
        res.json({ items });
      } catch {
        res.status(500).json({ error: "Failed to load signals queue." });
      }
    }
  );

  router.post(
    "/moderation/signals/:id/reject",
    options.requireModerationAuth,
    async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const note =
          typeof req.body?.reviewNote === "string" ? req.body.reviewNote : undefined;
        const updated = await options.signalService.rejectSignal(id, note);
        res.json({ item: updated });
      } catch (err) {
        if (err instanceof SignalServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: "Failed to reject signal." });
      }
    }
  );

  return router;
}
