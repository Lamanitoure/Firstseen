import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ArchiveMcpContext } from "./archiveContext";
import { registerContributionTools } from "./registerContributionTools";
import { registerQualityTools } from "./registerQualityTools";
import { registerResearchTools } from "./registerResearchTools";

/** Composes the independently scoped First Seen MCP capability groups. */
export function registerFirstSeenTools(
  server: McpServer,
  ctx: ArchiveMcpContext
): void {
  registerResearchTools(server, ctx);
  registerQualityTools(server, ctx);
  registerContributionTools(server, ctx);
}

export function createFirstSeenMcpServer(ctx: ArchiveMcpContext): McpServer {
  const server = new McpServer({
    name: "first-seen",
    version: ctx.config.schema_version,
  });
  registerFirstSeenTools(server, ctx);
  return server;
}
