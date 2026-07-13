import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseBingHtml } from "../../../../src/providers/bing/bing.parser.js";

function loadFixture(name: string): string {
  return readFileSync(join(import.meta.dirname, "../../../fixtures/bing", name), "utf-8");
}

describe("parseBingHtml", () => {
  it("parses standard results", () => {
    const html = loadFixture("standard-results.html");
    const result = parseBingHtml(html);

    expect(result.hasChallenge).toBe(false);
    expect(result.isRateLimited).toBe(false);
    expect(result.isEmpty).toBe(false);
    expect(result.results.length).toBe(3);

    expect(result.results[0]!.title).toBe("Example Bing Result 1");
    expect(result.results[0]!.url).toBe("https://example.com/page1");
    expect(result.results[0]!.snippet).toContain("first Bing search result");
  });

  it("handles empty results", () => {
    const html = loadFixture("empty-results.html");
    const result = parseBingHtml(html);

    expect(result.isEmpty).toBe(true);
    expect(result.results).toEqual([]);
    expect(result.hasChallenge).toBe(false);
  });

  it("detects challenge pages", () => {
    const html = loadFixture("challenge-page.html");
    const result = parseBingHtml(html);

    expect(result.hasChallenge).toBe(true);
    expect(result.results).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("handles malformed HTML gracefully", () => {
    const result = parseBingHtml("<html><body><p>Not a search page</p></body></html>");
    expect(result.results).toBeDefined();
    expect(result.hasChallenge).toBe(false);
  });
});
