import { describe, it, expect } from "vitest";
import { SearchInputSchema } from "../../../src/schemas/config.schema.js";

describe("SearchInputSchema", () => {
  it("accepts valid minimal input", () => {
    const result = SearchInputSchema.safeParse({ query: "hello world" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.query).toBe("hello world");
      expect(result.data.max_results).toBe(10);
      expect(result.data.strategy).toBe("fallback");
      expect(result.data.region).toBe("us-en");
      expect(result.data.language).toBe("en");
      expect(result.data.time_range).toBe("any");
      expect(result.data.safe_search).toBe("moderate");
      expect(result.data.deduplicate).toBe(true);
    }
  });

  it("rejects empty query", () => {
    const result = SearchInputSchema.safeParse({ query: "" });
    expect(result.success).toBe(false);
  });

  it("rejects query exceeding 500 chars", () => {
    const result = SearchInputSchema.safeParse({ query: "a".repeat(501) });
    expect(result.success).toBe(false);
  });

  it("accepts max_results at boundaries", () => {
    expect(SearchInputSchema.safeParse({ query: "test", max_results: 1 }).success).toBe(true);
    expect(SearchInputSchema.safeParse({ query: "test", max_results: 25 }).success).toBe(true);
  });

  it("rejects max_results out of bounds", () => {
    expect(SearchInputSchema.safeParse({ query: "test", max_results: 0 }).success).toBe(false);
    expect(SearchInputSchema.safeParse({ query: "test", max_results: 26 }).success).toBe(false);
  });

  it("accepts all valid time_range values", () => {
    for (const tr of ["day", "week", "month", "year", "any"] as const) {
      expect(SearchInputSchema.safeParse({ query: "test", time_range: tr }).success).toBe(true);
    }
  });

  it("rejects invalid time_range", () => {
    expect(SearchInputSchema.safeParse({ query: "test", time_range: "hour" }).success).toBe(false);
  });

  it("rejects include_domains exceeding 20 items", () => {
    const domains = Array.from({ length: 21 }, (_, i) => `domain${i}.com`);
    expect(SearchInputSchema.safeParse({ query: "test", include_domains: domains }).success).toBe(false);
  });

  it("rejects exclude_domains exceeding 50 items", () => {
    const domains = Array.from({ length: 51 }, (_, i) => `domain${i}.com`);
    expect(SearchInputSchema.safeParse({ query: "test", exclude_domains: domains }).success).toBe(false);
  });

  it("rejects timeout_ms below minimum", () => {
    expect(SearchInputSchema.safeParse({ query: "test", timeout_ms: 999 }).success).toBe(false);
  });
});
