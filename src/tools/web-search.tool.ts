/**
 * web_search MCP tool — search the general web.
 *
 * Uses the orchestrator pipeline with DuckDuckGo + Bing fallback.
 */

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { getLogger } from "../observability/logger.js";
import { SearchInputSchema } from "../schemas/config.schema.js";
import { DuckDuckGoProvider } from "../providers/duckduckgo/duckduckgo.provider.js";
import { BingProvider } from "../providers/bing/bing.provider.js";
import { MemoryCache } from "../cache/memory-cache.js";
import { orchestrateSearch } from "../search/orchestrator.js";

// Module-level singletons
let initialized = false;
const providers = [new DuckDuckGoProvider(), new BingProvider()];
const cache = new MemoryCache(250);

export function registerWebSearchTool(server: McpServer, config: AppConfig): void {
  if (!initialized) {
    initialized = true;
  }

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

      logger.info("web_search called", {
        query: config.redactQueries ? "[REDACTED]" : args.query,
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

      const input = parseResult.data;

      // Filter to requested providers
      let activeProviders = providers;
      if (input.providers && input.providers.length > 0) {
        activeProviders = providers.filter((p) => input.providers!.includes(p.id));
        if (activeProviders.length === 0) activeProviders = providers;
      }

      // Run through orchestrator
      const orchestrationResult = await orchestrateSearch(
        {
          query: input.query,
          maxResults: input.max_results,
          timeRange: input.time_range,
          region: input.region,
          language: input.language,
          safeSearch: input.safe_search,
          includeDomains: input.include_domains,
          excludeDomains: input.exclude_domains,
          deduplicate: input.deduplicate,
          timeoutMs: input.timeout_ms,
        },
        {
          providers: activeProviders,
          strategy: input.strategy,
          cache,
          config,
        },
      );

      // Build MCP output
      const output = {
        query: orchestrationResult.query,
        results: orchestrationResult.results,
        provider_attempts: orchestrationResult.providerAttempts,
        cached: orchestrationResult.cached,
        partial: orchestrationResult.partial,
        warnings: orchestrationResult.warnings,
        duration_ms: orchestrationResult.durationMs,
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
