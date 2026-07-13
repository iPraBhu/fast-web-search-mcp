/**
 * Provider interface — contract for all search provider adapters.
 */

export interface ProviderCapabilities {
  web: boolean;
  news: boolean;
  images: boolean;
  timeRange: boolean;
  region: boolean;
  language: boolean;
  safeSearch: boolean;
  siteFilter: boolean;
}

export interface ProviderContext {
  timeoutMs: number;
  safeSearch: "off" | "moderate" | "strict";
  region: string;
  language: string;
}

export interface ProviderSearchRequest {
  query: string;
  maxResults: number;
  timeRange?: "day" | "week" | "month" | "year" | "any";
  region?: string;
  language?: string;
  safeSearch?: "off" | "moderate" | "strict";
  includeDomains?: string[];
  excludeDomains?: string[];
}

export interface RawSearchResult {
  title: string;
  url: string;
  snippet?: string;
  displayUrl?: string;
  publishedAt?: string;
  language?: string;
}

export interface ProviderSearchResponse {
  provider: string;
  results: RawSearchResult[];
  durationMs: number;
  warnings: string[];
  metadata?: Record<string, unknown>;
}

export interface SearchProvider {
  readonly id: string;
  readonly displayName: string;
  readonly capabilities: ProviderCapabilities;

  isConfigured(): boolean;
  search(request: ProviderSearchRequest, context: ProviderContext): Promise<ProviderSearchResponse>;
}
