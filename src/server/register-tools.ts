/**
 * Register all MCP tools on the server.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { registerWebSearchTool } from "../tools/web-search.tool.js";
import { registerFetchUrlTool } from "../tools/fetch-url.tool.js";
import { registerSearchAndFetchTool } from "../tools/search-and-fetch.tool.js";
import { registerNewsSearchTool } from "../tools/news-search.tool.js";
import { registerDiagnosticsTool } from "../tools/diagnostics.tool.js";
import { getLogger } from "../observability/logger.js";

export function registerTools(server: McpServer, config: AppConfig): void {
  const logger = getLogger();
  registerWebSearchTool(server, config);
  registerFetchUrlTool(server, config);
  registerSearchAndFetchTool(server, config);
  registerNewsSearchTool(server, config);

  if (config.diagnosticsEnabled) {
    registerDiagnosticsTool(server, config);
  }

  const tools = ["web_search", "fetch_url", "search_and_fetch", "news_search"];
  if (config.diagnosticsEnabled) tools.push("diagnostics");

  logger.info("Tools registered", { tools });
}
