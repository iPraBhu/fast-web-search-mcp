/**
 * search_and_fetch MCP tool — combined search + fetch research workflow.
 *
 * Executes a web search, selects top results, fetches them concurrently
 * with bounded parallelism, and returns extracted content.
 */

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { getLogger } from "../observability/logger.js";
import { SearchAndFetchInputSchema } from "../schemas/config.schema.js";
import { DuckDuckGoProvider } from "../providers/duckduckgo/duckduckgo.provider.js";
import { BingProvider } from "../providers/bing/bing.provider.js";
import { MemoryCache } from "../cache/memory-cache.js";
import { orchestrateSearch } from "../search/orchestrator.js";
import { fetchPage } from "../fetch/fetch-page.js";
import { isPrivateHost } from "../utils/domains.js";

// Module-level singletons
const providers = [new DuckDuckGoProvider(), new BingProvider()];
const cache = new MemoryCache(250);

export function registerSearchAndFetchTool(server: McpServer, config: AppConfig): void {
  server.tool(
    "search_and_fetch",
    "Search the web and fetch the best results. One call for research: search, rank, and fetch the best few pages.",
    {
      query: z.string().min(1).max(500).describe("Search query"),
      search_results: z.number().int().min(1).max(20).default(8).describe("Number of search results to consider"),
      fetch_results: z.number().int().min(1).max(5).default(3).describe("Number of pages to fetch"),
      providers: z.array(z.string()).optional().describe("Preferred providers"),
      strategy: z.enum(["fallback", "merge"]).default("fallback"),
      region: z.string().default("us-en"),
      language: z.string().default("en"),
      time_range: z.enum(["day", "week", "month", "year", "any"]).default("any"),
      include_domains: z.array(z.string()).max(20).optional(),
      exclude_domains: z.array(z.string()).max(50).optional(),
      max_characters_per_page: z.number().int().min(1000).max(100_000).default(20_000),
      total_character_budget: z.number().int().min(1000).max(500_000).default(100_000),
      timeout_ms: z.number().int().min(5000).max(120_000).optional(),
    },
    async (args) => {
      const logger = getLogger();
      const startTime = Date.now();
      const totalTimeout = args.timeout_ms || config.researchTimeoutMs;

      logger.info("search_and_fetch called", {
        query: config.redactQueries ? "[REDACTED]" : args.query,
        fetchResults: args.fetch_results,
      });

      // Validate input
      const parseResult = SearchAndFetchInputSchema.safeParse(args);
      if (!parseResult.success) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              error: {
                code: "INVALID_INPUT",
                message: "Invalid parameters",
                details: parseResult.error.flatten(),
              },
            }),
          }],
          isError: true,
        };
      }

      const input = parseResult.data;

      try {
        // Phase 1: Execute search
        let activeProviders = providers;
        if (input.providers && input.providers.length > 0) {
          activeProviders = providers.filter((p) => input.providers!.includes(p.id));
          if (activeProviders.length === 0) activeProviders = providers;
        }

        const searchResult = await orchestrateSearch(
          {
            query: input.query,
            maxResults: input.search_results,
            timeRange: input.time_range,
            region: input.region,
            language: input.language,
            safeSearch: "moderate",
            includeDomains: input.include_domains,
            excludeDomains: input.exclude_domains,
            deduplicate: true,
            timeoutMs: Math.min(totalTimeout, 20_000),
          },
          {
            providers: activeProviders,
            strategy: input.strategy,
            cache,
            config,
          },
        );

        // Phase 2: Select candidates for fetching
        const candidates = searchResult.results
          .filter((r) => {
            try {
              const url = new URL(r.url);
              if (url.protocol !== "https:" && url.protocol !== "http:") return false;
              if (isPrivateHost(url.hostname)) return false;
              return true;
            } catch {
              return false;
            }
          })
          .slice(0, input.fetch_results);

        // Phase 3: Fetch pages with bounded concurrency
        const pages: Array<{
          url: string;
          title?: string;
          content_type: string;
          content: string;
          character_count: number;
          fetched_at: string;
          warnings: string[];
        }> = [];

        const failures: Array<{
          url: string;
          error: string;
          code: string;
        }> = [];

        let totalCharacters = 0;
        const maxPerPage = Math.min(
          input.max_characters_per_page,
          input.total_character_budget - totalCharacters,
        );

        // Fetch sequentially with budget tracking
        for (const candidate of candidates) {
          if (totalCharacters >= input.total_character_budget) break;

          // Check timeout
          if (Date.now() - startTime > totalTimeout) {
            failures.push({
              url: candidate.url,
              error: "Operation timeout",
              code: "OPERATION_CANCELLED",
            });
            continue;
          }

          const remainingBudget = input.total_character_budget - totalCharacters;
          const charLimit = Math.min(maxPerPage, remainingBudget);

          try {
            const fetched = await fetchPage({
              url: candidate.url,
              output: "markdown",
              maxCharacters: charLimit,
              includeMetadata: true,
              timeoutMs: Math.min(config.fetchTimeoutMs, totalTimeout - (Date.now() - startTime)),
              config,
            });

            pages.push({
              url: fetched.finalUrl,
              title: fetched.title || candidate.title,
              content_type: fetched.contentType,
              content: fetched.content,
              character_count: fetched.characterCount,
              fetched_at: fetched.fetchedAt,
              warnings: fetched.warnings,
            });

            totalCharacters += fetched.characterCount;
          } catch (err) {
            failures.push({
              url: candidate.url,
              error: err instanceof Error ? err.message : String(err),
              code: "FETCH_FAILED",
            });
          }
        }

        const durationMs = Date.now() - startTime;
        const partial = searchResult.partial || failures.length > 0 || pages.length < input.fetch_results;

        const warnings = [...searchResult.warnings];
        if (failures.length > 0) {
          warnings.push(`${failures.length} page fetch(es) failed`);
        }

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              query: input.query,
              search_results: searchResult.results,
              pages,
              failures,
              partial,
              duration_ms: durationMs,
            }),
          }],
        };
      } catch (err) {
        logger.error("search_and_fetch failed", {
          error: err instanceof Error ? err.message : String(err),
        });

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              error: {
                code: "INTERNAL_ERROR",
                message: err instanceof Error ? err.message : String(err),
              },
            }),
          }],
          isError: true,
        };
      }
    },
  );
}
