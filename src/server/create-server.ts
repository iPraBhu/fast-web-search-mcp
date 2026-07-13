/**
 * Create the MCP server instance with tool registration.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getLogger } from "../observability/logger.js";
import type { AppConfig } from "../config/load-config.js";

export function createServer(_config: AppConfig): McpServer {
  const logger = getLogger();

  const server = new McpServer({
    name: "fast-web-search-mcp",
    version: "0.1.1",
  });

  logger.info("MCP server created", {
    name: "fast-web-search-mcp",
    version: "0.1.1",
  });

  return server;
}
