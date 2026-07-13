/**
 * Parse environment variables into configuration values.
 * Handles type coercion from string env vars to typed config.
 */

import { DEFAULTS } from "./defaults.js";

type LogLevel = "debug" | "info" | "warn" | "error";
type LogFormat = "text" | "json";
type SafeSearch = "off" | "moderate" | "strict";
type ProviderStrategy = "fallback" | "merge";

interface EnvironmentConfig {
  logLevel: LogLevel;
  logFormat: LogFormat;
  redactQueries: boolean;
  defaultRegion: string;
  defaultLanguage: string;
  safeSearch: SafeSearch;
  providers: string[];
  providerStrategy: ProviderStrategy;
  searchTimeoutMs: number;
  providerTimeoutMs: number;
  fetchTimeoutMs: number;
  researchTimeoutMs: number;
  maxSearchResults: number;
  maxFetchCharacters: number;
  maxSearchBodyBytes: number;
  maxPageBodyBytes: number;
  maxConcurrentSearches: number;
  maxConcurrentFetches: number;
  maxOutboundRequests: number;
  cacheEnabled: boolean;
  searchCacheTtlMs: number;
  newsCacheTtlMs: number;
  pageCacheTtlMs: number;
  cacheMaxEntries: number;
  globalExcludeDomains: string[];
  searxngUrl: string;
  diagnosticsEnabled: boolean;
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value === "true" || value === "1";
}

function parseIntSafe(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 0) return fallback;
  return parsed;
}

function parseStringList(value: string | undefined): string[] | undefined {
  if (!value) return undefined;
  const items = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
}

export function parseEnvironment(env: Record<string, string | undefined> = process.env): EnvironmentConfig {
  return {
    logLevel: (env.FWSMCP_LOG_LEVEL as LogLevel) || DEFAULTS.logLevel,
    logFormat: (env.FWSMCP_LOG_FORMAT as LogFormat) || DEFAULTS.logFormat,
    redactQueries: parseBool(env.FWSMCP_REDACT_QUERIES, DEFAULTS.redactQueries),
    defaultRegion: env.FWSMCP_DEFAULT_REGION || DEFAULTS.defaultRegion,
    defaultLanguage: env.FWSMCP_DEFAULT_LANGUAGE || DEFAULTS.defaultLanguage,
    safeSearch: (env.FWSMCP_SAFE_SEARCH as SafeSearch) || DEFAULTS.safeSearch,
    providers: parseStringList(env.FWSMCP_PROVIDERS) || [...DEFAULTS.providers],
    providerStrategy: (env.FWSMCP_PROVIDER_STRATEGY as ProviderStrategy) || DEFAULTS.providerStrategy,
    searchTimeoutMs: parseIntSafe(env.FWSMCP_SEARCH_TIMEOUT_MS, DEFAULTS.searchTimeoutMs),
    providerTimeoutMs: parseIntSafe(env.FWSMCP_PROVIDER_TIMEOUT_MS, DEFAULTS.providerTimeoutMs),
    fetchTimeoutMs: parseIntSafe(env.FWSMCP_FETCH_TIMEOUT_MS, DEFAULTS.fetchTimeoutMs),
    researchTimeoutMs: parseIntSafe(env.FWSMCP_RESEARCH_TIMEOUT_MS, DEFAULTS.researchTimeoutMs),
    maxSearchResults: parseIntSafe(env.FWSMCP_MAX_SEARCH_RESULTS, DEFAULTS.maxSearchResults),
    maxFetchCharacters: parseIntSafe(env.FWSMCP_MAX_FETCH_CHARACTERS, DEFAULTS.maxFetchCharacters),
    maxSearchBodyBytes: parseIntSafe(env.FWSMCP_MAX_SEARCH_BODY_BYTES, DEFAULTS.maxSearchBodyBytes),
    maxPageBodyBytes: parseIntSafe(env.FWSMCP_MAX_PAGE_BODY_BYTES, DEFAULTS.maxPageBodyBytes),
    maxConcurrentSearches: parseIntSafe(env.FWSMCP_MAX_CONCURRENT_SEARCHES, DEFAULTS.maxConcurrentSearches),
    maxConcurrentFetches: parseIntSafe(env.FWSMCP_MAX_CONCURRENT_FETCHES, DEFAULTS.maxConcurrentFetches),
    maxOutboundRequests: parseIntSafe(env.FWSMCP_MAX_OUTBOUND_REQUESTS, DEFAULTS.maxOutboundRequests),
    cacheEnabled: parseBool(env.FWSMCP_CACHE_ENABLED, DEFAULTS.cacheEnabled),
    searchCacheTtlMs: parseIntSafe(env.FWSMCP_SEARCH_CACHE_TTL_MS, DEFAULTS.searchCacheTtlMs),
    newsCacheTtlMs: parseIntSafe(env.FWSMCP_NEWS_CACHE_TTL_MS, DEFAULTS.newsCacheTtlMs),
    pageCacheTtlMs: parseIntSafe(env.FWSMCP_PAGE_CACHE_TTL_MS, DEFAULTS.pageCacheTtlMs),
    cacheMaxEntries: parseIntSafe(env.FWSMCP_CACHE_MAX_ENTRIES, DEFAULTS.cacheMaxEntries),
    globalExcludeDomains: parseStringList(env.FWSMCP_GLOBAL_EXCLUDE_DOMAINS) ?? [],
    searxngUrl: env.FWSMCP_SEARXNG_URL || DEFAULTS.searxngUrl,
    diagnosticsEnabled: parseBool(env.FWSMCP_DIAGNOSTICS_ENABLED, DEFAULTS.diagnosticsEnabled),
  };
}
