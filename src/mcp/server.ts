import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createStandaloneMcpContext } from "./archiveContext";
import { createFirstSeenMcpServer } from "./toolRegistry";

async function main(): Promise<void> {
  const ctx = await createStandaloneMcpContext();
  const server = createFirstSeenMcpServer(ctx);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // A stdio MCP server is a long-lived command, even when launched with a pipe
  // rather than an interactive terminal. Keep stdin flowing so Node retains the
  // process until the client closes the transport.
  process.stdin.resume();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
