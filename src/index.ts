/**
 * fast-web-search-mcp — Entry point.
 *
 * MCP server over stdio. All output to stdout is MCP protocol only.
 * All diagnostics go to stderr.
 */

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config/load-config.js";
import { getLogger, resetLogger } from "./observability/logger.js";
import { createServer } from "./server/create-server.js";
import { registerTools } from "./server/register-tools.js";

async function main(): Promise<void> {
  // Load configuration
  const config = await loadConfig();
  const logger = getLogger({
    level: config.logLevel as "debug" | "info" | "warn" | "error",
    format: config.logFormat as "text" | "json",
    redact: config.redactQueries,
  });

  logger.info("Starting fast-web-search-mcp");

  // Create MCP server
  const server = createServer(config);

  // Register tools
  registerTools(server, config);

  // Set up stdio transport
  const transport = new StdioServerTransport();

  // Graceful shutdown
  let isShuttingDown = false;

  const shutdown = async (reason: string, exitCode: number = 0): Promise<void> => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    logger.info("Shutdown initiated", { reason });

    try {
      await transport.close();
    } catch (err) {
      logger.error("Error closing transport", {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    logger.info("Shutdown complete");
    resetLogger();
    process.exit(exitCode);
  };

  process.on("SIGINT", () => shutdown("SIGINT", 0));
  process.on("SIGTERM", () => shutdown("SIGTERM", 0));

  process.on("uncaughtException", (error) => {
    logger.error("Uncaught exception", {
      error: error.message,
      stack: error.stack,
    });
    shutdown("uncaughtException", 1);
  });

  process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled rejection", {
      reason: reason instanceof Error ? reason.message : String(reason),
    });
    shutdown("unhandledRejection", 1);
  });

  // Handle stdin close (client disconnected)
  process.stdin.on("end", () => {
    shutdown("stdin closed", 0);
  });

  process.stdin.on("error", () => {
    shutdown("stdin error", 0);
  });

  // Connect server to transport
  await server.connect(transport);

  logger.info("MCP server connected via stdio", {
    pid: process.pid,
    nodeVersion: process.version,
  });
}

main().catch((error) => {
  process.stderr.write(
    JSON.stringify({
      level: "error",
      message: "Fatal startup error",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    }) + "\n",
  );
  process.exit(1);
});
