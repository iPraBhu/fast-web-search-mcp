/**
 * web_search MCP tool — search the general web.
 *
 * Phase 1: Stub that validates input and returns a placeholder.
 * Phase 2: Connect to DuckDuckGo provider.
 * Phase 3: Full orchestrator with caching, dedup, etc.
 */

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { getLogger } from "../observability/logger.js";
import { SearchInputSchema } from "../schemas/config.schema.js";

export function registerWebSearchTool(server: McpServer, _config: AppConfig): void {
  server.tool(
    "web_search",
    "Search the general web and return normalized results.",
    {
      query: z.string().min(1).max(500).describe("Search query, 1-500 characters"),
      max_results: z.number().int().min(1).max(25).default(10).describe("Maximum number of results (1-25)"),
      providers: z
        .array(z.string())
        .optional()
        .describe("Preferred providers in priority order"),
      strategy: z
        .enum(["fallback", "merge"])
        .default("fallback")
        .describe("Provider strategy: fallback tries providers in order, merge combines top 2"),
      region: z.string().default("us-en").describe("Region code"),
      language: z.string().default("en").describe("Language code"),
      time_range: z
        .enum(["day", "week", "month", "year", "any"])
        .default("any")
        .describe("Time range filter"),
      safe_search: z
        .enum(["off", "moderate", "strict"])
        .default("moderate")
        .describe("Safe search level"),
      include_domains: z
        .array(z.string())
        .max(20)
        .optional()
        .describe("Only include results from these domains"),
      exclude_domains: z
        .array(z.string())
        .max(50)
        .optional()
        .describe("Exclude results from these domains"),
      deduplicate: z.boolean().default(true).describe("Deduplicate results by URL"),
      timeout_ms: z
        .number()
        .int()
        .min(1000)
        .max(60_000)
        .optional()
        .describe("Operation timeout in milliseconds"),
    },
    async (args) => {
      const logger = getLogger();
      const startTime = Date.now();

      logger.info("web_search called", {
        query: _config.redactQueries ? "[REDACTED]" : args.query,
        maxResults: args.max_results,
      });

      // Validate input
      const parseResult = SearchInputSchema.safeParse(args);
      if (!parseResult.success) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: {
                  code: "INVALID_INPUT",
                  message: "Invalid search parameters",
                  details: parseResult.error.flatten(),
                },
              }),
            },
          ],
          isError: true,
        };
      }

      // Phase 1: Stub response — Phase 2 will replace with real provider
      const output = {
        query: args.query,
        results: [],
        provider_attempts: [],
        cached: false,
        partial: false,
        warnings: ["Stub implementation — provider not yet connected"],
        duration_ms: Date.now() - startTime,
      };

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(output),
          },
        ],
      };
    },
  );
}
