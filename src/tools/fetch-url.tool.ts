/**
 * fetch_url MCP tool — fetch and extract content from a public URL.
 */

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AppConfig } from "../config/load-config.js";
import { getLogger } from "../observability/logger.js";
import { FetchUrlInputSchema } from "../schemas/config.schema.js";
import { fetchPage } from "../fetch/fetch-page.js";

export function registerFetchUrlTool(server: McpServer, config: AppConfig): void {
  server.tool(
    "fetch_url",
    "Fetch a public HTTP(S) URL and return extracted content as clean Markdown or plain text.",
    {
      url: z.string().describe("HTTP or HTTPS URL to fetch"),
      output: z.enum(["markdown", "text"]).default("markdown").describe("Output format"),
      max_characters: z
        .number()
        .int()
        .min(100)
        .max(100_000)
        .default(20_000)
        .describe("Maximum characters to return"),
      include_metadata: z.boolean().default(true).describe("Include page metadata"),
      include_links: z.boolean().default(false).describe("Include extracted links"),
      timeout_ms: z
        .number()
        .int()
        .min(1000)
        .max(60_000)
        .optional()
        .describe("Fetch timeout in milliseconds"),
    },
    async (args) => {
      const logger = getLogger();

      let hostname = "unknown";
      try {
        hostname = new URL(args.url).hostname;
      } catch {
        // Use raw string if URL parsing fails
      }

      logger.info("fetch_url called", { url: hostname });

      // Validate input
      const parseResult = FetchUrlInputSchema.safeParse(args);
      if (!parseResult.success) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: {
                  code: "INVALID_INPUT",
                  message: "Invalid fetch parameters",
                  details: parseResult.error.flatten(),
                },
              }),
            },
          ],
          isError: true,
        };
      }

      const input = parseResult.data;

      try {
        const result = await fetchPage({
          url: input.url,
          output: input.output,
          maxCharacters: input.max_characters,
          includeMetadata: input.include_metadata,
          timeoutMs: input.timeout_ms || config.fetchTimeoutMs,
          config,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(result),
            },
          ],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        logger.error("fetch_url failed", { error: message, url: hostname });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                error: {
                  code: "FETCH_FAILED",
                  message,
                },
              }),
            },
          ],
          isError: true,
        };
      }
    },
  );
}
