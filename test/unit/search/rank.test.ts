import { describe, it, expect } from "vitest";
import { rankResults } from "../../../src/search/rank.js";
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

describe("rankResults", () => {
  it("assigns positions starting from 1", () => {
    const results = [
      makeResult({ position: 1 }),
      makeResult({ position: 2 }),
    ];
    const ranked = rankResults(results);
    expect(ranked[0]!.position).toBe(1);
    expect(ranked[1]!.position).toBe(2);
  });

  it("prefers results with metadata", () => {
    // 3 results, the middle one has rich metadata
    const results = [
      makeResult({ position: 1, title: "Basic A", url: "https://a.com/1", domain: "a.com" }),
      makeResult({
        position: 2,
        title: "Rich",
        url: "https://b.com/2",
        domain: "b.com",
        snippet: "Has snippet",
        published_at: new Date().toISOString(),
        language: "en",
        display_url: "b.com/2",
      }),
      makeResult({ position: 3, title: "Basic C", url: "https://c.com/3", domain: "c.com" }),
    ];
    const ranked = rankResults(results);
    // Rich result should rank first due to metadata bonuses
    expect(ranked[0]!.title).toBe("Rich");
  });

  it("applies domain match bonus", () => {
    // Give the non-matching domain the upstream advantage (position 1)
    const results = [
      makeResult({ position: 1, domain: "other.com", url: "https://other.com/a", title: "Other" }),
      makeResult({ position: 2, domain: "example.com", url: "https://example.com/b", title: "Match" }),
    ];
    const ranked = rankResults(results, { includeDomains: ["example.com"] });
    // Domain match bonus (5.0) should overcome upstream rank difference (10.0 vs 5.0)
    expect(ranked[0]!.domain).toBe("example.com");
  });

  it("all results get score property", () => {
    const results = [makeResult({ position: 1 }), makeResult({ position: 2 })];
    const ranked = rankResults(results);
    expect(ranked.every((r) => typeof r.score === "number")).toBe(true);
  });

  it("handles empty results", () => {
    expect(rankResults([])).toEqual([]);
  });
});
