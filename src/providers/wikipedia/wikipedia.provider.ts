/**
 * Wikipedia provider — REST API adapter for reference/entity lookup.
 *
 * Uses the Wikipedia REST API v1 for structured article search.
 * Useful for stable entity and concept lookup.
 */

import type {
  SearchProvider,
  ProviderCapabilities,
  ProviderContext,
  ProviderSearchRequest,
  ProviderSearchResponse,
} from "../provider.interface.js";
import { httpFetch } from "../../http/client.js";
import { getLogger } from "../../observability/logger.js";

interface WikipediaSearchResult {
  title: string;
  pageid: number;
  snippet: string;
  wordcount: number;
  timestamp: string;
}

interface WikipediaSearchResponse {
  query?: {
    search: WikipediaSearchResult[];
    searchinfo?: {
      totalhits: number;
    };
  };
}

export class WikipediaProvider implements SearchProvider {
  readonly id = "wikipedia";
  readonly displayName = "Wikipedia";
  readonly capabilities: ProviderCapabilities = {
    web: false,
    news: false,
    images: false,
    timeRange: false,
    region: false,
    language: true,
    safeSearch: false,
    siteFilter: false,
  };

  isConfigured(): boolean {
    return true; // Always available — public API
  }

  private getApiUrl(language: string): string {
    const lang = language || "en";
    return `https://${lang}.wikipedia.org/w/api.php`;
  }

  async search(
    request: ProviderSearchRequest,
    context: ProviderContext,
  ): Promise<ProviderSearchResponse> {
    const logger = getLogger();
    const startTime = Date.now();
    const warnings: string[] = [];

    const apiUrl = this.getApiUrl(request.language || context.language);
    const params = new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: request.query,
      srlimit: String(Math.min(request.maxResults, 20)),
      format: "json",
      origin: "*",
    });

    const url = `${apiUrl}?${params.toString()}`;
    logger.debug("Wikipedia request", { query: "[REDACTED]" });

    try {
      const response = await httpFetch({
        url,
        timeoutMs: context.timeoutMs,
        maxBodyBytes: 1_048_576, // 1 MB
      });

      const data = JSON.parse(response.body) as WikipediaSearchResponse;

      if (!data.query || !data.query.search) {
        warnings.push("Wikipedia returned unexpected response format");
        return {
          provider: this.id,
          results: [],
          durationMs: Date.now() - startTime,
          warnings,
        };
      }

      const results = data.query.search.map((item) => {
        // Strip HTML tags from snippet
        const snippet = item.snippet.replace(/<[^>]*>/g, "").trim();
        const title = item.title;
        const lang = request.language || context.language || "en";

        return {
          title,
          url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
          snippet,
          language: lang,
        };
      });

      logger.info("Wikipedia search completed", {
        resultCount: results.length,
        durationMs: Date.now() - startTime,
      });

      return {
        provider: this.id,
        results: results.slice(0, request.maxResults),
        durationMs: Date.now() - startTime,
        warnings,
      };
    } catch (err) {
      const durationMs = Date.now() - startTime;
      logger.error("Wikipedia search failed", {
        error: err instanceof Error ? err.message : String(err),
        durationMs,
      });

      return {
        provider: this.id,
        results: [],
        durationMs,
        warnings: [`Wikipedia request failed: ${err instanceof Error ? err.message : String(err)}`],
        metadata: { error: true },
      };
    }
  }
}
