/**
 * Zod-based configuration schema for runtime validation.
 */

import { z } from "zod";

export const LogLevelSchema = z.enum(["debug", "info", "warn", "error"]);
export const LogFormatSchema = z.enum(["text", "json"]);
export const SafeSearchSchema = z.enum(["off", "moderate", "strict"]);
export const ProviderStrategySchema = z.enum(["fallback", "merge"]);
export const TimeRangeSchema = z.enum(["day", "week", "month", "year", "any"]);
export const OutputFormatSchema = z.enum(["markdown", "text"]);

export const SearchInputSchema = z.object({
  query: z.string().min(1).max(500),
  max_results: z.number().int().min(1).max(25).default(10),
  providers: z.array(z.string()).optional(),
  strategy: ProviderStrategySchema.default("fallback"),
  region: z.string().default("us-en"),
  language: z.string().default("en"),
  time_range: TimeRangeSchema.default("any"),
  safe_search: SafeSearchSchema.default("moderate"),
  include_domains: z.array(z.string()).max(20).optional(),
  exclude_domains: z.array(z.string()).max(50).optional(),
  deduplicate: z.boolean().default(true),
  timeout_ms: z.number().int().min(1000).max(60_000).optional(),
});

export type SearchInput = z.infer<typeof SearchInputSchema>;

export const NewsSearchInputSchema = z.object({
  query: z.string().min(1).max(500),
  max_results: z.number().int().min(1).max(25).default(10),
  providers: z.array(z.string()).optional(),
  region: z.string().default("us-en"),
  language: z.string().default("en"),
  time_range: z.enum(["day", "week", "month"]).default("week"),
  include_domains: z.array(z.string()).max(20).optional(),
  exclude_domains: z.array(z.string()).max(50).optional(),
  timeout_ms: z.number().int().min(1000).max(60_000).optional(),
});

export type NewsSearchInput = z.infer<typeof NewsSearchInputSchema>;

export const FetchUrlInputSchema = z.object({
  url: z.string().refine(
    (val) => {
      try {
        const url = new URL(val);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Must be a valid HTTP or HTTPS URL" },
  ),
  output: OutputFormatSchema.default("markdown"),
  max_characters: z.number().int().min(100).max(100_000).default(20_000),
  include_metadata: z.boolean().default(true),
  include_links: z.boolean().default(false),
  timeout_ms: z.number().int().min(1000).max(60_000).optional(),
});

export type FetchUrlInput = z.infer<typeof FetchUrlInputSchema>;

export const SearchAndFetchInputSchema = z.object({
  query: z.string().min(1).max(500),
  search_results: z.number().int().min(1).max(20).default(8),
  fetch_results: z.number().int().min(1).max(5).default(3),
  providers: z.array(z.string()).optional(),
  strategy: ProviderStrategySchema.default("fallback"),
  region: z.string().default("us-en"),
  language: z.string().default("en"),
  time_range: TimeRangeSchema.default("any"),
  include_domains: z.array(z.string()).max(20).optional(),
  exclude_domains: z.array(z.string()).max(50).optional(),
  max_characters_per_page: z.number().int().min(1000).max(100_000).default(20_000),
  total_character_budget: z.number().int().min(1000).max(500_000).default(100_000),
  timeout_ms: z.number().int().min(1000).max(120_000).optional(),
});

export type SearchAndFetchInput = z.infer<typeof SearchAndFetchInputSchema>;

export const DiagnosticsInputSchema = z.object({});

// Output schemas
export const SearchResultSchema = z.object({
  position: z.number(),
  title: z.string(),
  url: z.string(),
  display_url: z.string().optional(),
  snippet: z.string().optional(),
  provider: z.string(),
  source_type: z.enum(["web", "news", "reference"]),
  published_at: z.string().optional(),
  crawled_at: z.string().optional(),
  language: z.string().optional(),
  domain: z.string(),
  score: z.number().optional(),
});

export type SearchResult = z.infer<typeof SearchResultSchema>;

export const ProviderAttemptSchema = z.object({
  provider: z.string(),
  success: z.boolean(),
  duration_ms: z.number(),
  result_count: z.number(),
  error: z.string().optional(),
  warnings: z.array(z.string()).optional(),
});

export type ProviderAttempt = z.infer<typeof ProviderAttemptSchema>;

export const WebSearchOutputSchema = z.object({
  query: z.string(),
  results: z.array(SearchResultSchema),
  provider_attempts: z.array(ProviderAttemptSchema),
  cached: z.boolean(),
  partial: z.boolean(),
  warnings: z.array(z.string()),
  duration_ms: z.number(),
});

export const FetchedPageSchema = z.object({
  url: z.string(),
  title: z.string().optional(),
  content_type: z.string(),
  content: z.string(),
  character_count: z.number(),
  fetched_at: z.string(),
  warnings: z.array(z.string()),
});

export const FetchFailureSchema = z.object({
  url: z.string(),
  error: z.string(),
  code: z.string(),
});

export const SearchAndFetchOutputSchema = z.object({
  query: z.string(),
  search_results: z.array(SearchResultSchema),
  pages: z.array(FetchedPageSchema),
  failures: z.array(FetchFailureSchema),
  partial: z.boolean(),
  duration_ms: z.number(),
});
