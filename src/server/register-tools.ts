/**
 * Register all MCP tools on the server.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { registerWebSearchTool } from "../tools/web-search.tool.js";
import { getLogger } from "../observability/logger.js";

export function registerTools(server: McpServer, config: AppConfig): void {
  const logger = getLogger();
  registerWebSearchTool(server, config);

  // Phase 7: These will be added in later phases
  // registerNewsSearchTool(server, config);
  // registerFetchUrlTool(server, config);
  // registerSearchAndFetchTool(server, config);
  // if (config.diagnosticsEnabled) registerDiagnosticsTool(server, config);

  logger.info("Tools registered", { tools: ["web_search"] });
}
