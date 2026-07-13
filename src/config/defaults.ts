/**
 * Configuration defaults for fast-web-search-mcp.
 *
 * All values here are safe, non-surprising defaults.
 * Environment variables and JSON config can override these.
 */

export const DEFAULTS = {
  // Server
  logLevel: "warn" as const,
  logFormat: "text" as const,
  redactQueries: true,

  // Search defaults
  defaultRegion: "us-en",
  defaultLanguage: "en",
  safeSearch: "moderate" as const,

  // Providers
  providers: ["duckduckgo", "bing", "wikipedia"] as string[],
  providerStrategy: "fallback" as const,

  // Timeouts (ms)
  searchTimeoutMs: 20_000,
  providerTimeoutMs: 10_000,
  fetchTimeoutMs: 15_000,
  researchTimeoutMs: 45_000,

  // Limits
  maxSearchResults: 25,
  maxFetchCharacters: 100_000,
  maxSearchBodyBytes: 3_145_728, // 3 MB
  maxPageBodyBytes: 8_388_608, // 8 MB

  // Concurrency
  maxConcurrentSearches: 2,
  maxConcurrentFetches: 3,
  maxOutboundRequests: 4,

  // Cache
  cacheEnabled: true,
  searchCacheTtlMs: 900_000, // 15 minutes
  newsCacheTtlMs: 300_000, // 5 minutes
  pageCacheTtlMs: 1_800_000, // 30 minutes
  cacheMaxEntries: 250,

  // Privacy
  globalExcludeDomains: [] as string[],

  // Optional
  searxngUrl: "",
  diagnosticsEnabled: false,
} as const;
