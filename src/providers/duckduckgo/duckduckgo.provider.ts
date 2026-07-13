/**
 * DuckDuckGo HTML endpoint adapter.
 */

import type {
  SearchProvider,
  ProviderCapabilities,
  ProviderContext,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "../provider.interface.js";
import { httpFetch } from "../../http/client.js";
import { parseDuckDuckGoHtml } from "./duckduckgo.parser.js";
import { getLogger } from "../../observability/logger.js";

export class DuckDuckGoProvider implements SearchProvider {
  readonly id = "duckduckgo";
  readonly displayName = "DuckDuckGo";
  readonly capabilities: ProviderCapabilities = {
    web: true,
    news: false,
    images: false,
    timeRange: true,
    region: true,
    language: true,
    safeSearch: true,
    siteFilter: false, // DDG uses !bang syntax, not site: operator in HTML
  };

  isConfigured(): boolean {
    return true; // Always available — no API key needed
  }

  private buildSearchUrl(request: ProviderSearchRequest, context: ProviderContext): string {
    const params = new URLSearchParams();

    params.set("q", request.query);

    // Region mapping for DDG
    const region = request.region || context.region;
    if (region) {
      params.set("kl", region);
    }

    // Safe search
    const safeSearch = request.safeSearch || context.safeSearch;
    if (safeSearch === "strict") {
      params.set("kp", "1");
    } else if (safeSearch === "moderate") {
      params.set("kp", "-2");
    }

    // Time range
    if (request.timeRange && request.timeRange !== "any") {
      const dfMap: Record<string, string> = {
        day: "d",
        week: "w",
        month: "m",
        year: "y",
      };
      const df = dfMap[request.timeRange];
      if (df) {
        params.set("df", df);
      }
    }

    return `https://html.duckduckgo.com/html/?${params.toString()}`;
  }

  async search(
    request: ProviderSearchRequest,
    context: ProviderContext,
  ): Promise<ProviderSearchResponse> {
    const logger = getLogger();
    const startTime = Date.now();
    const warnings: string[] = [];

    const url = this.buildSearchUrl(request, context);
    logger.debug("DuckDuckGo request", { url: new URL(url).hostname, query: "[REDACTED]" });

    try {
      const response = await httpFetch({
        url,
        timeoutMs: context.timeoutMs,
        maxBodyBytes: 3_145_728, // 3 MB
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      });

      const parseResult = parseDuckDuckGoHtml(response.body);

      if (parseResult.hasChallenge) {
        logger.warn("DuckDuckGo challenge detected");
        return {
          provider: this.id,
          results: [],
          durationMs: Date.now() - startTime,
          warnings: ["DuckDuckGo returned a challenge/captcha page"],
          metadata: { challenge: true },
        };
      }

      if (parseResult.isRateLimited) {
        logger.warn("DuckDuckGo rate limit detected");
        return {
          provider: this.id,
          results: [],
          durationMs: Date.now() - startTime,
          warnings: ["DuckDuckGo rate limit reached"],
          metadata: { rateLimited: true },
        };
      }

      warnings.push(...parseResult.warnings);

      // Apply domain filters if provided
      let filteredResults = parseResult.results;
      if (request.includeDomains && request.includeDomains.length > 0) {
        filteredResults = filteredResults.filter((r) => {
          try {
            const hostname = new URL(r.url).hostname.toLowerCase();
            return request.includeDomains!.some(
              (d) => hostname === d.toLowerCase() || hostname.endsWith("." + d.toLowerCase()),
            );
          } catch {
            return false;
          }
        });
      }

      if (request.excludeDomains && request.excludeDomains.length > 0) {
        filteredResults = filteredResults.filter((r) => {
          try {
            const hostname = new URL(r.url).hostname.toLowerCase();
            return !request.excludeDomains!.some(
              (d) => hostname === d.toLowerCase() || hostname.endsWith("." + d.toLowerCase()),
            );
          } catch {
            return true; // Keep if URL parsing fails
          }
        });
      }

      // Limit results
      const limitedResults = filteredResults.slice(0, request.maxResults);

      logger.info("DuckDuckGo search completed", {
        resultCount: limitedResults.length,
        durationMs: Date.now() - startTime,
      });

      return {
        provider: this.id,
        results: limitedResults,
        durationMs: Date.now() - startTime,
        warnings,
      };
    } catch (err) {
      const durationMs = Date.now() - startTime;
      logger.error("DuckDuckGo search failed", {
        error: err instanceof Error ? err.message : String(err),
        durationMs,
      });

      return {
        provider: this.id,
        results: [],
        durationMs,
        warnings: [`DuckDuckGo request failed: ${err instanceof Error ? err.message : String(err)}`],
        metadata: { error: true },
      };
    }
  }
}
