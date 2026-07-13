/**
 * Register all MCP tools on the server.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { registerWebSearchTool } from "../tools/web-search.tool.js";
import { registerFetchUrlTool } from "../tools/fetch-url.tool.js";
import { getLogger } from "../observability/logger.js";

export function registerTools(server: McpServer, config: AppConfig): void {
  const logger = getLogger();
  registerWebSearchTool(server, config);
  registerFetchUrlTool(server, config);

  // Phase 6: search_and_fetch
  // Phase 7: news_search, diagnostics

  logger.info("Tools registered", { tools: ["web_search", "fetch_url"] });
}
