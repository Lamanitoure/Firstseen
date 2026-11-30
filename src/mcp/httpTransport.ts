import express, { type Request, type Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { resolveClientIp } from "../submissions/httpUtils";
import { createSlidingWindowLimiter } from "../submissions/rateLimit";
import type { ArchiveMcpContext } from "./archiveContext";
import { createFirstSeenMcpServer } from "./toolRegistry";

export function createMcpHttpRouter(ctx: ArchiveMcpContext): express.Router {
  const router = express.Router();
  router.use(express.json({ limit: "256kb" }));

  const limiter = createSlidingWindowLimiter({
    windowMs: 60_000,
    maxRequests: 60,
  });

  router.post("/", async (req: Request, res: Response) => {
    const ip = resolveClientIp(req);
    const limit = limiter.check(ip);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSec));
      res.status(429).json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Too many MCP requests. Please wait." },
        id: null,
      });
      return;
    }

    const server = createFirstSeenMcpServer(ctx);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on("close", () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal MCP server error" },
          id: null,
        });
      }
    }
  });

  const methodNotAllowed = (_req: Request, res: Response) => {
    res.status(405).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Method not allowed. Use POST for stateless Streamable HTTP MCP requests.",
      },
      id: null,
    });
  };

  router.get("/", methodNotAllowed);
  router.delete("/", methodNotAllowed);

  return router;
}
