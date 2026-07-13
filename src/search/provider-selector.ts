/**
 * Provider selector — determines which providers to query based on strategy.
 */

import type { SearchProvider } from "../providers/provider.interface.js";

export type ProviderStrategy = "fallback" | "merge";

export interface ProviderSelection {
  providers: SearchProvider[];
  strategy: ProviderStrategy;
}

/**
 * Select providers based on strategy and available providers.
 */
export function selectProviders(
  availableProviders: SearchProvider[],
  strategy: ProviderStrategy,
  requestedProviders?: string[],
): ProviderSelection {
  // Filter to requested providers if specified
  let candidates = availableProviders;
  if (requestedProviders && requestedProviders.length > 0) {
    candidates = availableProviders.filter((p) => requestedProviders.includes(p.id));
    // If no requested providers are available, fall back to all
    if (candidates.length === 0) {
      candidates = availableProviders;
    }
  }

  switch (strategy) {
    case "fallback":
      // Return providers in order — orchestrator tries them one by one
      return { providers: candidates, strategy: "fallback" };

    case "merge":
      // Return top 2 providers for concurrent querying
      return { providers: candidates.slice(0, 2), strategy: "merge" };

    default:
      return { providers: candidates, strategy: "fallback" };
  }
}
