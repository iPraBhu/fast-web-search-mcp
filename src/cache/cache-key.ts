/**
 * Cache key generation — deterministic keys for search and fetch operations.
 */

/**
 * Generate a cache key for a search operation.
 */
export function generateSearchCacheKey(params: {
  toolKind: string;
  query: string;
  maxResults: number;
  providers?: string[];
  strategy: string;
  region: string;
  language: string;
  timeRange: string;
  safeSearch: string;
  includeDomains?: string[];
  excludeDomains?: string[];
}): string {
  const parts = [
    params.toolKind,
    params.query.toLowerCase().replace(/\s+/g, " ").trim(),
    `n${params.maxResults}`,
    `s${params.strategy}`,
    `r${params.region}`,
    `l${params.language}`,
    `t${params.timeRange}`,
    `ss${params.safeSearch}`,
  ];

  if (params.providers && params.providers.length > 0) {
    parts.push(`p${params.providers.sort().join(",")}`);
  }

  if (params.includeDomains && params.includeDomains.length > 0) {
    parts.push(`inc${params.includeDomains.sort().join(",")}`);
  }

  if (params.excludeDomains && params.excludeDomains.length > 0) {
    parts.push(`exc${params.excludeDomains.sort().join(",")}`);
  }

  return parts.join(":");
}

/**
 * Generate a cache key for a fetch operation.
 */
export function generateFetchCacheKey(params: {
  url: string;
  output: string;
  maxCharacters: number;
}): string {
  const normalizedUrl = params.url
    .toLowerCase()
    .replace(/#.*$/, "")
    .replace(/\/$/, "");
  return `fetch:${normalizedUrl}:${params.output}:${params.maxCharacters}`;
}
