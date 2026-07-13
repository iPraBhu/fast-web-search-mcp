import { describe, it, expect } from "vitest";
import { normalizeResults } from "../../../src/search/normalize.js";
import type { RawSearchResult } from "../../../src/providers/provider.interface.js";

describe("normalizeResults", () => {
  it("normalizes raw results with correct positions", () => {
    const raw: RawSearchResult[] = [
      { title: "First", url: "https://example.com/1", snippet: "Snippet 1" },
      { title: "Second", url: "https://example.com/2", snippet: "Snippet 2" },
    ];

    const results = normalizeResults(raw, { provider: "test", sourceType: "web" });

    expect(results).toHaveLength(2);
    expect(results[0]!.position).toBe(1);
    expect(results[0]!.title).toBe("First");
    expect(results[0]!.provider).toBe("test");
    expect(results[0]!.source_type).toBe("web");
    expect(results[0]!.domain).toBe("example.com");

    expect(results[1]!.position).toBe(2);
  });

  it("uses custom start index", () => {
    const raw: RawSearchResult[] = [
      { title: "First", url: "https://example.com/1" },
    ];

    const results = normalizeResults(raw, { provider: "test", sourceType: "web", startIndex: 5 });
    expect(results[0]!.position).toBe(6);
  });

  it("canonicalizes URLs", () => {
    const raw: RawSearchResult[] = [
      { title: "Test", url: "https://EXAMPLE.COM/page#section" },
    ];

    const results = normalizeResults(raw, { provider: "test", sourceType: "web" });
    expect(results[0]!.url).toBe("https://example.com/page");
  });

  it("trims whitespace from titles", () => {
    const raw: RawSearchResult[] = [
      { title: "  Spaced Title  ", url: "https://example.com" },
    ];

    const results = normalizeResults(raw, { provider: "test", sourceType: "web" });
    expect(results[0]!.title).toBe("Spaced Title");
  });
});
