/**
 * SearXNG optional provider — queries a user-configured personal SearXNG instance.
 *
 * Activated only when SEARXNG_URL is configured.
 * Never discovers or rotates public instances automatically.
 * Prefers JSON response format.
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

interface SearxngResult {
  title: string;
  url: string;
  content?: string;
  publishedDate?: string;
  engine?: string;
}

interface SearxngResponse {
  results: SearxngResult[];
  suggestions?: string[];
  unresponsive_engines?: Array<[string, string]>;
}

export class SearxngProvider implements SearchProvider {
  readonly id = "searxng";
  readonly displayName = "SearXNG";
  readonly capabilities: ProviderCapabilities = {
    web: true,
    news: true,
    images: false,
    timeRange: true,
    region: false,
    language: true,
    safeSearch: true,
    siteFilter: true,
  };

  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  isConfigured(): boolean {
    return this.baseUrl.length > 0 && this.baseUrl.startsWith("http");
  }

  private buildSearchUrl(request: ProviderSearchRequest, context: ProviderContext): string {
    const params = new URLSearchParams({
      q: request.query,
      format: "json",
      categories: "general",
    });

    // Safe search
    const safeSearch = request.safeSearch || context.safeSearch;
    const safeMap: Record<string, string> = { off: "0", moderate: "1", strict: "2" };
    params.set("safesearch", safeMap[safeSearch] || "1");

    // Language
    if (request.language || context.language) {
      params.set("language", request.language || context.language);
    }

    // Time range
    if (request.timeRange && request.timeRange !== "any") {
      const timeMap: Record<string, string> = {
        day: "day",
        week: "week",
        month: "month",
        year: "year",
      };
      const timeRange = timeMap[request.timeRange];
      if (timeRange) {
        params.set("time_range", timeRange);
      }
    }

    return `${this.baseUrl}/search?${params.toString()}`;
  }

  async search(
    request: ProviderSearchRequest,
    context: ProviderContext,
  ): Promise<ProviderSearchResponse> {
    const logger = getLogger();
    const startTime = Date.now();
    const warnings: string[] = [];

    if (!this.isConfigured()) {
      return {
        provider: this.id,
        results: [],
        durationMs: Date.now() - startTime,
        warnings: ["SearXNG is not configured — no base URL set"],
      };
    }

    const url = this.buildSearchUrl(request, context);
    logger.debug("SearXNG request", { url: this.baseUrl, query: "[REDACTED]" });

    try {
      const response = await httpFetch({
        url,
        timeoutMs: context.timeoutMs,
        maxBodyBytes: 2_097_152, // 2 MB
        headers: {
          Accept: "application/json",
        },
      });

      const data = JSON.parse(response.body) as SearxngResponse;

      if (!data.results || !Array.isArray(data.results)) {
        warnings.push("SearXNG returned unexpected response format");
        return {
          provider: this.id,
          results: [],
          durationMs: Date.now() - startTime,
          warnings,
        };
      }

      // Report unresponsive engines
      if (data.unresponsive_engines && data.unresponsive_engines.length > 0) {
        const engines = data.unresponsive_engines.map(([name, reason]) => `${name}: ${reason}`);
        warnings.push(`Unresponsive engines: ${engines.join(", ")}`);
      }

      let results = data.results.map((item) => ({
        title: item.title,
        url: item.url,
        snippet: item.content,
        publishedAt: item.publishedDate,
      }));

      // Apply domain filters
      if (request.includeDomains && request.includeDomains.length > 0) {
        results = results.filter((r) => {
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
        results = results.filter((r) => {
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

      logger.info("SearXNG search completed", {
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
      logger.error("SearXNG search failed", {
        error: err instanceof Error ? err.message : String(err),
        durationMs,
      });

      return {
        provider: this.id,
        results: [],
        durationMs,
        warnings: [`SearXNG request failed: ${err instanceof Error ? err.message : String(err)}`],
        metadata: { error: true },
      };
    }
  }
}
