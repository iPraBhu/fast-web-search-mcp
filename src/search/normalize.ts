/**
 * Search result normalization — converts raw provider results to normalized schema.
 */

import type { RawSearchResult } from "../providers/provider.interface.js";
import type { SearchResult } from "../schemas/config.schema.js";
import { canonicalizeUrl, extractDomain } from "../utils/domains.js";

export interface NormalizeOptions {
  provider: string;
  sourceType: "web" | "news" | "reference";
  startIndex?: number;
}

/**
 * Normalize raw results from a provider into the standard SearchResult schema.
 */
export function normalizeResults(
  rawResults: RawSearchResult[],
  options: NormalizeOptions,
): SearchResult[] {
  const { provider, sourceType, startIndex = 0 } = options;

  return rawResults.map((raw, index) => {
    const url = canonicalizeUrl(raw.url);
    const domain = extractDomain(url);

    return {
      position: startIndex + index + 1,
      title: raw.title.trim(),
      url,
      display_url: raw.displayUrl,
      snippet: raw.snippet,
      provider,
      source_type: sourceType,
      published_at: raw.publishedAt,
      language: raw.language,
      domain,
    };
  });
}
