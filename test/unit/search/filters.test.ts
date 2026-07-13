import { describe, it, expect } from "vitest";
import { applyDomainFilters } from "../../../src/search/filters.js";
import type { SearchResult } from "../../../src/schemas/config.schema.js";

function makeResult(domain: string): SearchResult {
  return {
    position: 1,
    title: `Test ${domain}`,
    url: `https://${domain}/page`,
    provider: "test",
    source_type: "web",
    domain,
  };
}

describe("applyDomainFilters", () => {
  it("returns all results when no filters", () => {
    const results = [makeResult("a.com"), makeResult("b.com")];
    const filtered = applyDomainFilters(results, {});
    expect(filtered.results).toHaveLength(2);
    expect(filtered.filteredCount).toBe(0);
  });

  it("filters by include domains", () => {
    const results = [makeResult("a.com"), makeResult("b.com"), makeResult("a.com")];
    const filtered = applyDomainFilters(results, { includeDomains: ["a.com"] });
    expect(filtered.results).toHaveLength(2);
    expect(filtered.filteredCount).toBe(1);
  });

  it("filters by exclude domains", () => {
    const results = [makeResult("a.com"), makeResult("b.com")];
    const filtered = applyDomainFilters(results, { excludeDomains: ["b.com"] });
    expect(filtered.results).toHaveLength(1);
    expect(filtered.results[0]!.domain).toBe("a.com");
  });

  it("matches subdomains", () => {
    const results = [
      makeResult("www.example.com"),
      makeResult("blog.example.com"),
      makeResult("other.com"),
    ];
    const filtered = applyDomainFilters(results, { includeDomains: ["example.com"] });
    expect(filtered.results).toHaveLength(2);
  });

  it("returns unfiltered results if filtering removes all", () => {
    const results = [makeResult("a.com"), makeResult("b.com")];
    const filtered = applyDomainFilters(results, { includeDomains: ["c.com"] });
    expect(filtered.results).toHaveLength(2); // Falls back to all
    expect(filtered.warnings.length).toBeGreaterThan(0);
  });

  it("applies global exclude domains", () => {
    const results = [makeResult("a.com"), makeResult("b.com")];
    const filtered = applyDomainFilters(results, { globalExcludeDomains: ["b.com"] });
    expect(filtered.results).toHaveLength(1);
  });
});
