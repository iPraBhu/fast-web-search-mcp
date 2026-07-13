/**
 * Search orchestrator — full pipeline for executing searches.
 *
 * Flow:
 * Validate input → cache check → coalesce → select providers →
 * rate limit → execute → normalize → filter → dedup → rank → cache → return
 */

import type { SearchProvider, ProviderContext, ProviderSearchRequest } from "../providers/provider.interface.js";
import type { SearchResult, ProviderAttempt } from "../schemas/config.schema.js";
import type { Cache } from "../cache/cache.interface.js";
import type { AppConfig } from "../config/load-config.js";
import { generateSearchCacheKey } from "../cache/cache-key.js";
import { normalizeResults } from "./normalize.js";
import { deduplicateResults } from "./deduplicate.js";
import { rankResults } from "./rank.js";
import { applyDomainFilters } from "./filters.js";
import { RequestCoalescer } from "./coalescer.js";
import { RateLimiter } from "./rate-limiter.js";
import { getLogger } from "../observability/logger.js";

export interface OrchestratorOptions {
  providers: SearchProvider[];
  strategy: "fallback" | "merge";
  cache: Cache<unknown>;
  config: AppConfig;
}

export interface SearchOrchestrationRequest {
  query: string;
  maxResults: number;
  timeRange?: "day" | "week" | "month" | "year" | "any";
  region: string;
  language: string;
  safeSearch: "off" | "moderate" | "strict";
  includeDomains?: string[];
  excludeDomains?: string[];
  deduplicate: boolean;
  timeoutMs?: number;
}

export interface SearchOrchestrationResult {
  query: string;
  results: SearchResult[];
  providerAttempts: ProviderAttempt[];
  cached: boolean;
  partial: boolean;
  warnings: string[];
  durationMs: number;
}

// Module-level singletons for coalescing and rate limiting
const coalescer = new RequestCoalescer<SearchOrchestrationResult>();
const rateLimiter = new RateLimiter(1500);

/**
 * Execute a search through the full orchestrator pipeline.
 */
export async function orchestrateSearch(
  request: SearchOrchestrationRequest,
  options: OrchestratorOptions,
): Promise<SearchOrchestrationResult> {
  const logger = getLogger();
  const startTime = Date.now();
  const { providers, strategy, cache, config } = options;

  // Generate cache key
  const cacheKey = generateSearchCacheKey({
    toolKind: "web_search",
    query: request.query,
    maxResults: request.maxResults,
    providers: providers.map((p) => p.id),
    strategy,
    region: request.region,
    language: request.language,
    timeRange: request.timeRange ?? "any",
    safeSearch: request.safeSearch,
    includeDomains: request.includeDomains,
    excludeDomains: request.excludeDomains,
  });

  // Check cache
  const cached = cache.get(cacheKey);
  if (cached && cached.hit) {
    logger.debug("Cache hit", { key: cacheKey });
    const result = cached.value as SearchOrchestrationResult;
    return { ...result, cached: true };
  }

  logger.debug("Cache miss", { key: cacheKey });

  // Coalesce concurrent identical requests
  return coalescer.acquire(cacheKey, async () => {
    const providerContext: ProviderContext = {
      timeoutMs: request.timeoutMs ?? config.providerTimeoutMs,
      safeSearch: request.safeSearch,
      region: request.region,
      language: request.language,
    };

    const allResults: SearchResult[] = [];
    const providerAttempts: ProviderAttempt[] = [];
    const warnings: string[] = [];
    let partial = false;

    if (strategy === "fallback") {
      // Try providers in order until we have enough results
      for (const provider of providers) {
        if (allResults.length >= request.maxResults) break;

        const { attempt, results: providerResults } = await executeProvider(provider, {
          query: request.query,
          maxResults: request.maxResults - allResults.length,
          timeRange: request.timeRange,
          region: request.region,
          language: request.language,
          safeSearch: request.safeSearch,
          includeDomains: request.includeDomains,
          excludeDomains: request.excludeDomains,
        }, providerContext);

        allResults.push(...providerResults);
        providerAttempts.push(attempt);

        if (attempt.success) {
          rateLimiter.reportSuccess(provider.id);
        } else {
          rateLimiter.reportRateLimited(provider.id);
          partial = true;
          warnings.push(...(attempt.warnings ?? []));
        }

        // Break if we have enough
        if (allResults.length >= request.maxResults) break;
      }
    } else {
      // Merge strategy — query top providers concurrently
      const topProviders = providers.slice(0, 2);
      const settled = await Promise.allSettled(
        topProviders.map((provider) =>
          executeProvider(provider, {
            query: request.query,
            maxResults: request.maxResults,
            timeRange: request.timeRange,
            region: request.region,
            language: request.language,
            safeSearch: request.safeSearch,
            includeDomains: request.includeDomains,
            excludeDomains: request.excludeDomains,
          }, providerContext),
        ),
      );

      for (const result of settled) {
        if (result.status === "fulfilled") {
          allResults.push(...result.value.results);
          providerAttempts.push(result.value.attempt);
          if (result.value.attempt.success) {
            rateLimiter.reportSuccess(result.value.attempt.provider);
          } else {
            partial = true;
            warnings.push(...(result.value.attempt.warnings ?? []));
          }
        } else {
          partial = true;
          warnings.push(`Provider call failed: ${result.reason}`);
        }
      }
    }

    // Apply domain filters
    const filtered = applyDomainFilters(allResults, {
      includeDomains: request.includeDomains,
      excludeDomains: request.excludeDomains,
      globalExcludeDomains: config.globalExcludeDomains,
    });
    warnings.push(...filtered.warnings);

    // Deduplicate
    const deduplicated = deduplicateResults(filtered.results, { enabled: request.deduplicate });

    // Rank
    const ranked = rankResults(deduplicated);

    // Cap results
    const capped = ranked.slice(0, request.maxResults);

    // Build result
    const durationMs = Date.now() - startTime;
    const result: SearchOrchestrationResult = {
      query: request.query,
      results: capped,
      providerAttempts,
      cached: false,
      partial: partial || capped.length < request.maxResults,
      warnings,
      durationMs,
    };

    // Cache successful results
    if (capped.length > 0) {
      const cacheTtl = config.searchCacheTtlMs;
      cache.set(cacheKey, result, cacheTtl);
    }

    return result;
  });
}

interface ProviderExecutionResult {
  attempt: ProviderAttempt;
  results: SearchResult[];
}

async function executeProvider(
  provider: SearchProvider,
  request: ProviderSearchRequest,
  context: ProviderContext,
): Promise<ProviderExecutionResult> {
  const logger = getLogger();
  const startTime = Date.now();

  try {
    // Wait for rate limiter
    await rateLimiter.acquire(provider.id);

    logger.debug("Provider attempt started", { provider: provider.id });

    const response = await provider.search(request, context);

    // Normalize results
    const normalized = normalizeResults(response.results, {
      provider: response.provider,
      sourceType: "web",
    });

    const durationMs = Date.now() - startTime;

    logger.debug("Provider attempt completed", {
      provider: provider.id,
      resultCount: normalized.length,
      durationMs,
    });

    return {
      attempt: {
        provider: provider.id,
        success: normalized.length > 0,
        duration_ms: durationMs,
        result_count: normalized.length,
        error: response.warnings.length > 0 ? response.warnings.join("; ") : undefined,
        warnings: response.warnings,
      },
      results: normalized,
    };
  } catch (err) {
    const durationMs = Date.now() - startTime;
    const message = err instanceof Error ? err.message : String(err);

    logger.error("Provider attempt failed", {
      provider: provider.id,
      error: message,
      durationMs,
    });

    return {
      attempt: {
        provider: provider.id,
        success: false,
        duration_ms: durationMs,
        result_count: 0,
        error: message,
      },
      results: [],
    };
  }
}
