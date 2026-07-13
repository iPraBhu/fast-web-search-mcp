/**
 * Domain filters — include and exclude domain matching.
 */

import type { SearchResult } from "../schemas/config.schema.js";

export interface DomainFilterOptions {
  includeDomains?: string[];
  excludeDomains?: string[];
  globalExcludeDomains?: string[];
}

export interface DomainFilterResult {
  results: SearchResult[];
  filteredCount: number;
  warnings: string[];
}

/**
 * Apply domain include/exclude filters to search results.
 */
export function applyDomainFilters(
  results: SearchResult[],
  options: DomainFilterOptions,
): DomainFilterResult {
  const { includeDomains = [], excludeDomains = [], globalExcludeDomains = [] } = options;
  const warnings: string[] = [];
  let filtered = [...results];
  let totalFiltered = 0;

  // Apply include filter (must match at least one)
  if (includeDomains.length > 0) {
    const before = filtered.length;
    filtered = filtered.filter((result) => {
      return domainMatchesAny(result.domain, includeDomains);
    });
    totalFiltered += before - filtered.length;
  }

  // Apply exclude filter (must not match any)
  const allExcludes = [...excludeDomains, ...globalExcludeDomains];
  if (allExcludes.length > 0) {
    const before = filtered.length;
    filtered = filtered.filter((result) => {
      return !domainMatchesAny(result.domain, allExcludes);
    });
    totalFiltered += before - filtered.length;
  }

  if (filtered.length === 0 && results.length > 0 && totalFiltered > 0) {
    warnings.push("Domain filtering removed all results — returning unfiltered results");
    filtered = results;
    totalFiltered = 0;
  }

  return {
    results: filtered,
    filteredCount: totalFiltered,
    warnings,
  };
}

function domainMatchesAny(domain: string, domains: string[]): boolean {
  const lowerDomain = domain.toLowerCase();
  return domains.some((filterDomain) => {
    const lowerFilter = filterDomain.toLowerCase();
    return lowerDomain === lowerFilter || lowerDomain.endsWith("." + lowerFilter);
  });
}
