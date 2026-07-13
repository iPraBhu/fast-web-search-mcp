import { describe, it, expect } from "vitest";
import { deduplicateResults } from "../../../src/search/deduplicate.js";
import type { SearchResult } from "../../../src/schemas/config.schema.js";

function makeResult(overrides: Partial<SearchResult>): SearchResult {
  return {
    position: 1,
    title: "Test",
    url: "https://example.com",
    provider: "test",
    source_type: "web",
    domain: "example.com",
    ...overrides,
  };
}

describe("deduplicateResults", () => {
  it("removes exact URL duplicates", () => {
    const results = [
      makeResult({ url: "https://example.com/page", title: "Page A" }),
      makeResult({ url: "https://example.com/page", title: "Page B" }),
    ];

    const deduped = deduplicateResults(results);
    expect(deduped).toHaveLength(1);
  });

  it("keeps different URLs", () => {
    const results = [
      makeResult({ url: "https://example.com/page1", title: "Page One" }),
      makeResult({ url: "https://example.com/page2", title: "Page Two" }),
    ];

    const deduped = deduplicateResults(results);
    expect(deduped).toHaveLength(2);
  });

  it("deduplicates by domain + path ignoring scheme and trailing slash", () => {
    const results = [
      makeResult({ url: "https://example.com/page" }),
      makeResult({ url: "http://example.com/page/" }),
    ];

    const deduped = deduplicateResults(results);
    expect(deduped).toHaveLength(1);
  });

  it("prefers result with richer metadata", () => {
    const results = [
      makeResult({ url: "https://example.com/page", title: "Basic" }),
      makeResult({
        url: "https://example.com/page",
        title: "Rich",
        snippet: "Has snippet",
        display_url: "example.com/page",
      }),
    ];

    const deduped = deduplicateResults(results);
    expect(deduped).toHaveLength(1);
    expect(deduped[0]!.title).toBe("Rich");
  });

  it("preserves ordering", () => {
    const results = [
      makeResult({ url: "https://a.com/1", position: 1, domain: "a.com", title: "Site A" }),
      makeResult({ url: "https://b.com/2", position: 2, domain: "b.com", title: "Site B" }),
      makeResult({ url: "https://c.com/3", position: 3, domain: "c.com", title: "Site C" }),
    ];

    const deduped = deduplicateResults(results);
    expect(deduped.map((r) => r.position)).toEqual([1, 2, 3]);
  });

  it("returns empty array for empty input", () => {
    expect(deduplicateResults([])).toEqual([]);
  });

  it("can be disabled", () => {
    const results = [
      makeResult({ url: "https://example.com/page" }),
      makeResult({ url: "https://example.com/page" }),
    ];

    const deduped = deduplicateResults(results, { enabled: false });
    expect(deduped).toHaveLength(2);
  });
});
