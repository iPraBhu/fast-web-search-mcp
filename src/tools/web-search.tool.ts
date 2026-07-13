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
import { DuckDuckGoProvider } from "../providers/duckduckgo/duckduckgo.provider.js";
import { normalizeResults } from "../search/normalize.js";

export function registerWebSearchTool(server: McpServer, config: AppConfig): void {
  // Phase 2: Single provider — Phase 3 adds registry and fallback
  const ddg = new DuckDuckGoProvider();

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

      // Execute search with DuckDuckGo provider
      const providerContext = {
        timeoutMs: input.timeout_ms ?? config.providerTimeoutMs,
        safeSearch: input.safe_search,
        region: input.region,
        language: input.language,
      };

      const providerResponse = await ddg.search(
        {
          query: input.query,
          maxResults: input.max_results,
          timeRange: input.time_range,
          region: input.region,
          language: input.language,
          safeSearch: input.safe_search,
          includeDomains: input.include_domains,
          excludeDomains: input.exclude_domains,
        },
        providerContext,
      );

      // Normalize results
      const normalizedResults = normalizeResults(providerResponse.results, {
        provider: providerResponse.provider,
        sourceType: "web",
      });

      // Build output
      const output = {
        query: input.query,
        results: normalizedResults,
        provider_attempts: [
          {
            provider: providerResponse.provider,
            success: providerResponse.results.length > 0,
            duration_ms: providerResponse.durationMs,
            result_count: providerResponse.results.length,
            warnings: providerResponse.warnings,
          },
        ],
        cached: false,
        partial: providerResponse.warnings.length > 0,
        warnings: providerResponse.warnings,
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
