import express, { type Request, type Response } from "express";
import { resolveClientIp } from "./httpUtils";
import { ModerationAuthManager } from "./moderationAuth";
import { createSlidingWindowLimiter } from "./rateLimit";
import { SubmissionService, SubmissionServiceError } from "./service";

export function createModerationRoutes(options: {
  service: SubmissionService;
  auth: ModerationAuthManager;
  requireModerationAuth: express.RequestHandler;
}): express.Router {
  const router = express.Router();

  const authLimiter = createSlidingWindowLimiter({
    windowMs: 15 * 60_000,
    maxRequests: 20,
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

  router.get(
    "/moderation/submissions",
    options.requireModerationAuth,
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
    options.requireModerationAuth,
    async (req: Request, res: Response) => {
      try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const note =
          typeof req.body?.reviewNote === "string" ? req.body.reviewNote : undefined;
        const editedCandidate =
          req.body && typeof req.body === "object" && "candidate" in req.body
            ? req.body.candidate
            : undefined;
        const updated = await options.service.approveSubmission(
          id,
          note,
          editedCandidate
        );
        res.json({ item: updated });
      } catch (err) {
        if (err instanceof SubmissionServiceError) {
          res.status(err.statusCode).json({
            error: err.message,
            ...(err.issues ? { issues: err.issues } : {}),
          });
          return;
        }
        res.status(500).json({ error: "Failed to approve submission." });
      }
    }
  );

  router.post(
    "/moderation/submissions/:id/reject",
    options.requireModerationAuth,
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
