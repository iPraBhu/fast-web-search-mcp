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

const VERSION = "0.1.0";

function handleCliArgs(): void {
  const args = process.argv.slice(2);

  if (args.includes("--version") || args.includes("-v")) {
    console.log(VERSION);
    process.exit(0);
  }

  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
fast-web-search-mcp v${VERSION}

A fast, lightweight, local MCP server for free web search and webpage extraction.

USAGE
  fast-web-search-mcp              Start the MCP server (stdio transport)
  fast-web-search-mcp --version    Print version and exit
  fast-web-search-mcp --help       Show this help message

ENVIRONMENT VARIABLES
  FWSMCP_LOG_LEVEL                 Log level: debug, info, warn, error (default: warn)
  FWSMCP_DEFAULT_REGION            Default region code (default: us-en)
  FWSMCP_DEFAULT_LANGUAGE          Default language code (default: en)
  FWSMCP_PROVIDERS                 Comma-separated providers (default: duckduckgo,bing,wikipedia)
  FWSMCP_PROVIDER_STRATEGY         Strategy: fallback or merge (default: fallback)
  FWSMCP_CACHE_ENABLED             Enable cache: true or false (default: true)
  FWSMCP_SEARXNG_URL               Optional SearXNG instance URL
  FWSMCP_DIAGNOSTICS_ENABLED       Enable diagnostics tool (default: false)

See https://github.com/iPraBhu/fast-web-search-mcp for full documentation.
`);
    process.exit(0);
  }
}

async function main(): Promise<void> {
  // Handle CLI flags before starting MCP server
  handleCliArgs();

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
