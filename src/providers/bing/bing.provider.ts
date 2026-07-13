/**
 * Bing HTML search endpoint adapter.
 */

import type {
  SearchProvider,
  ProviderCapabilities,
  ProviderContext,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "../provider.interface.js";
import { httpFetch } from "../../http/client.js";
import { parseBingHtml } from "./bing.parser.js";
import { getLogger } from "../../observability/logger.js";

export class BingProvider implements SearchProvider {
  readonly id = "bing";
  readonly displayName = "Bing";
  readonly capabilities: ProviderCapabilities = {
    web: true,
    news: false,
    images: false,
    timeRange: true,
    region: false,
    language: false,
    safeSearch: true,
    siteFilter: true, // Bing supports site: operator
  };

  isConfigured(): boolean {
    return true; // Always available — no API key needed for HTML endpoint
  }

  private buildSearchUrl(request: ProviderSearchRequest, context: ProviderContext): string {
    const params = new URLSearchParams();

    let query = request.query;

    // Add site: filter if include_domains specified
    if (request.includeDomains && request.includeDomains.length > 0) {
      const siteFilter = request.includeDomains.map((d) => `site:${d}`).join(" OR ");
      query = `(${siteFilter}) ${query}`;
    }

    params.set("q", query);

    // Safe search — Bing uses 'adlt' parameter (adult level)
    const safeSearch = request.safeSearch || context.safeSearch;
    if (safeSearch === "strict") {
      params.set("adlt", "strict");
    } else if (safeSearch === "off") {
      params.set("adlt", "off");
    }
    // moderate is Bing's default, no parameter needed

    // Count
    params.set("count", String(Math.min(request.maxResults, 20)));

    return `https://www.bing.com/search?${params.toString()}`;
  }

  async search(
    request: ProviderSearchRequest,
    context: ProviderContext,
  ): Promise<ProviderSearchResponse> {
    const logger = getLogger();
    const startTime = Date.now();
    const warnings: string[] = [];

    const url = this.buildSearchUrl(request, context);
    logger.debug("Bing request", { url: new URL(url).hostname, query: "[REDACTED]" });

    try {
      const response = await httpFetch({
        url,
        timeoutMs: context.timeoutMs,
        maxBodyBytes: 3_145_728, // 3 MB
      });

      const parseResult = parseBingHtml(response.body);

      if (parseResult.hasChallenge) {
        logger.warn("Bing challenge detected");
        return {
          provider: this.id,
          results: [],
          durationMs: Date.now() - startTime,
          warnings: ["Bing returned a challenge/captcha page"],
          metadata: { challenge: true },
        };
      }

      if (parseResult.isRateLimited) {
        logger.warn("Bing rate limit detected");
        return {
          provider: this.id,
          results: [],
          durationMs: Date.now() - startTime,
          warnings: ["Bing rate limit reached"],
          metadata: { rateLimited: true },
        };
      }

      warnings.push(...parseResult.warnings);

      // Apply exclude filter (include is handled by site: query operator)
      let filteredResults = parseResult.results;
      if (request.excludeDomains && request.excludeDomains.length > 0) {
        filteredResults = filteredResults.filter((r) => {
          try {
            const hostname = new URL(r.url).hostname.toLowerCase();
            return !request.excludeDomains!.some(
              (d) => hostname === d.toLowerCase() || hostname.endsWith("." + d.toLowerCase()),
            );
          } catch {
            return true;
          }
        });
      }

      const limitedResults = filteredResults.slice(0, request.maxResults);

      logger.info("Bing search completed", {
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
      logger.error("Bing search failed", {
        error: err instanceof Error ? err.message : String(err),
        durationMs,
      });

      return {
        provider: this.id,
        results: [],
        durationMs,
        warnings: [`Bing request failed: ${err instanceof Error ? err.message : String(err)}`],
        metadata: { error: true },
      };
    }
  }
}
