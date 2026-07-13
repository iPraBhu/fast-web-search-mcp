/**
 * Result deduplication — removes duplicate results by URL and title similarity.
 */

import type { SearchResult } from "../schemas/config.schema.js";
import { canonicalizeUrl } from "../utils/domains.js";

export interface DeduplicateOptions {
  enabled: boolean;
}

/**
 * Deduplicate search results.
 *
 * Priority:
 * 1. Exact canonical URL
 * 2. Same domain + normalized path
 * 3. Near-identical title on same domain
 *
 * When duplicates exist, prefer the one with richer metadata.
 */
export function deduplicateResults(
  results: SearchResult[],
  options: DeduplicateOptions = { enabled: true },
): SearchResult[] {
  if (!options.enabled || results.length === 0) return results;

  const seen = new Map<string, number>(); // canonical URL -> index in unique array
  const domainPath = new Map<string, number>(); // domain+path -> index
  const titleDomain = new Map<string, number>(); // title+domain -> index
  const unique: SearchResult[] = [];

  for (const result of results) {
    const canonical = canonicalizeUrl(result.url);

    // Check exact URL match
    if (seen.has(canonical)) {
      mergeProviders(unique, seen.get(canonical)!, result);
      continue;
    }

    // Check domain + path
    const dpKey = `${result.domain}:${getNormalPath(canonical)}`;
    if (domainPath.has(dpKey)) {
      mergeProviders(unique, domainPath.get(dpKey)!, result);
      continue;
    }

    // Check title + domain
    const titleKey = `${result.domain}:${result.title.toLowerCase().replace(/\s+/g, " ").trim()}`;
    if (titleDomain.has(titleKey)) {
      mergeProviders(unique, titleDomain.get(titleKey)!, result);
      continue;
    }

    // New unique result
    const idx = unique.length;
    unique.push(result);
    seen.set(canonical, idx);
    domainPath.set(dpKey, idx);
    titleDomain.set(titleKey, idx);
  }

  return unique;
}

function getNormalPath(urlString: string): string {
  try {
    const url = new URL(urlString);
    return url.pathname.replace(/\/$/, "") || "/";
  } catch {
    return urlString;
  }
}

function mergeProviders(results: SearchResult[], existingIndex: number, newResult: SearchResult): void {
  const existing = results[existingIndex]!;
  // Prefer the one with richer metadata
  const existingScore = scoreMetadata(existing);
  const newScore = scoreMetadata(newResult);

  if (newScore > existingScore) {
    results[existingIndex] = newResult;
  }
}

function scoreMetadata(result: SearchResult): number {
  let score = 0;
  if (result.snippet) score += 1;
  if (result.published_at) score += 1;
  if (result.display_url) score += 0.5;
  if (result.language) score += 0.5;
  return score;
}
