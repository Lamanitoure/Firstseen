import { findOrigin, pathBetween } from "../core/answers";
import { ReferenceBackend } from "../core/reference";
import type { AppConfig } from "../schema/config.schema";
import type { Trend } from "../schema/trend.schema";

interface ModelContextToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool: (tool: ModelContextToolSpec) => void;
    unregisterTool?: (name: string) => void;
  };
}

export function registerWebMcpTools(
  trends: Trend[],
  config: AppConfig,
  lang: string
): () => void {
  const nav = navigator as NavigatorWithModelContext;
  if (!nav.modelContext || typeof nav.modelContext.registerTool !== "function") {
    return () => {};
  }

  const backend = new ReferenceBackend(trends, config);
  const siteUrl = window.location.origin;

  const tools: ModelContextToolSpec[] = [
    {
      name: "find_origin",
      description:
        "Find the earliest documented appearance of a trend by name, alias, creator, or URL.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          lang: { type: "string" },
        },
        required: ["query"],
      },
      execute: async (args) =>
        findOrigin(String(args.query ?? ""), trends, backend, config, {
          lang: typeof args.lang === "string" ? args.lang : lang,
          siteUrl,
        }),
    },
    {
      name: "path_between",
      description:
        "Trace the chronological propagation chain from earliest documented trace to an ISO 3166-1 alpha-2 country.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          country: { type: "string" },
          lang: { type: "string" },
        },
        required: ["query", "country"],
      },
      execute: async (args) =>
        pathBetween(
          String(args.query ?? ""),
          String(args.country ?? ""),
          trends,
          backend,
          config,
          {
            lang: typeof args.lang === "string" ? args.lang : lang,
            siteUrl,
          }
        ),
    },
  ];

  for (const tool of tools) {
    try {
      nav.modelContext.registerTool(tool);
    } catch {
      // Ignore duplicate registration across hot navigation
    }
  }

  return () => {
    for (const tool of tools) {
      try {
        nav.modelContext?.unregisterTool?.(tool.name);
      } catch {
        // Ignore cleanup failures
      }
    }
  };
}
