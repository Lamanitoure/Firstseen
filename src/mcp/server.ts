import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createStandaloneMcpContext } from "./archiveContext";
import { createFirstSeenMcpServer } from "./toolRegistry";

async function main(): Promise<void> {
  const ctx = createStandaloneMcpContext();
  const server = createFirstSeenMcpServer(ctx);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
