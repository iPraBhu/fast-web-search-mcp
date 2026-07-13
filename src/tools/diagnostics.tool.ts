/**
 * diagnostics MCP tool — return non-sensitive server diagnostics.
 *
 * Disabled by default. Enable with FWSMCP_DIAGNOSTICS_ENABLED=true.
 * Never exposes: secrets, IP addresses, search history, full paths.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { getLogger } from "../observability/logger.js";

export function registerDiagnosticsTool(server: McpServer, config: AppConfig): void {
  server.tool(
    "diagnostics",
    "Return non-sensitive server diagnostics for troubleshooting.",
    {},
    async () => {
      const logger = getLogger();
      logger.debug("diagnostics called");

      const output = {
        version: "0.1.0",
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        enabledProviders: ["duckduckgo", "bing", "wikipedia"],
        cacheEnabled: config.cacheEnabled,
        diagnosticsEnabled: config.diagnosticsEnabled,
        limits: {
          maxSearchResults: config.maxSearchResults,
          maxFetchCharacters: config.maxFetchCharacters,
          searchTimeoutMs: config.searchTimeoutMs,
          providerTimeoutMs: config.providerTimeoutMs,
          fetchTimeoutMs: config.fetchTimeoutMs,
        },
        concurrency: {
          maxConcurrentSearches: config.maxConcurrentSearches,
          maxConcurrentFetches: config.maxConcurrentFetches,
        },
        cache: {
          maxEntries: config.cacheMaxEntries,
          searchTtlMs: config.searchCacheTtlMs,
          newsTtlMs: config.newsCacheTtlMs,
          pageTtlMs: config.pageCacheTtlMs,
        },
        uptime: Math.floor(process.uptime()),
        memoryUsage: {
          rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
          heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        },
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
