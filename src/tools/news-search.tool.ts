/**
 * news_search MCP tool — search for recent news articles.
 *
 * Uses providers that support news results (DDG news, Bing news).
 * Returns date-sensitive results with publisher info.
 */

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { getLogger } from "../observability/logger.js";
import { NewsSearchInputSchema } from "../schemas/config.schema.js";
import { DuckDuckGoProvider } from "../providers/duckduckgo/duckduckgo.provider.js";
import { BingProvider } from "../providers/bing/bing.provider.js";
import { MemoryCache } from "../cache/memory-cache.js";
import { orchestrateSearch } from "../search/orchestrator.js";

const providers = [new DuckDuckGoProvider(), new BingProvider()];
const cache = new MemoryCache(250);

export function registerNewsSearchTool(server: McpServer, config: AppConfig): void {
  server.tool(
    "news_search",
    "Search for recent news articles. Returns date-sensitive results with publisher and publication time.",
    {
      query: z.string().min(1).max(500).describe("News search query"),
      max_results: z.number().int().min(1).max(25).default(10).describe("Maximum number of results"),
      providers: z.array(z.string()).optional().describe("Preferred providers"),
      region: z.string().default("us-en").describe("Region code"),
      language: z.string().default("en").describe("Language code"),
      time_range: z.enum(["day", "week", "month"]).default("week").describe("Time range filter"),
      include_domains: z.array(z.string()).max(20).optional().describe("Only include these domains"),
      exclude_domains: z.array(z.string()).max(50).optional().describe("Exclude these domains"),
      timeout_ms: z.number().int().min(1000).max(60_000).optional().describe("Timeout in ms"),
    },
    async (args) => {
      const logger = getLogger();

      logger.info("news_search called", {
        query: config.redactQueries ? "[REDACTED]" : args.query,
        maxResults: args.max_results,
      });

      const parseResult = NewsSearchInputSchema.safeParse(args);
      if (!parseResult.success) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              error: {
                code: "INVALID_INPUT",
                message: "Invalid news search parameters",
                details: parseResult.error.flatten(),
              },
            }),
          }],
          isError: true,
        };
      }

      const input = parseResult.data;

      // Use news-capable providers
      let activeProviders = providers.filter((p) => p.capabilities.news || p.capabilities.web);
      if (input.providers && input.providers.length > 0) {
        activeProviders = providers.filter((p) => input.providers!.includes(p.id));
        if (activeProviders.length === 0) activeProviders = providers;
      }

      const result = await orchestrateSearch(
        {
          query: input.query,
          maxResults: input.max_results,
          timeRange: input.time_range,
          region: input.region,
          language: input.language,
          safeSearch: "moderate",
          includeDomains: input.include_domains,
          excludeDomains: input.exclude_domains,
          deduplicate: true,
          timeoutMs: input.timeout_ms,
        },
        {
          providers: activeProviders,
          strategy: "fallback",
          cache,
          config,
        },
      );

      const output = {
        query: result.query,
        results: result.results.map((r) => ({
          ...r,
          source_type: "news" as const,
        })),
        provider_attempts: result.providerAttempts,
        cached: result.cached,
        partial: result.partial,
        warnings: [
          ...result.warnings,
          "Publication dates are only included when provided by the source. Dates may be missing or approximate.",
        ],
        duration_ms: result.durationMs,
      };

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify(output),
        }],
      };
    },
  );
}
