import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDuckDuckGoHtml } from "../../../../src/providers/duckduckgo/duckduckgo.parser.js";

function loadFixture(name: string): string {
  return readFileSync(join(import.meta.dirname, "../../../fixtures/duckduckgo", name), "utf-8");
}

describe("parseDuckDuckGoHtml", () => {
  it("parses standard results", () => {
    const html = loadFixture("standard-results.html");
    const result = parseDuckDuckGoHtml(html);

    expect(result.hasChallenge).toBe(false);
    expect(result.isRateLimited).toBe(false);
    expect(result.isEmpty).toBe(false);
    expect(result.results.length).toBe(4);

    // First result has a direct URL
    expect(result.results[0]!.title).toBe("Example Result 1");
    expect(result.results[0]!.url).toBe("https://example.com/page1");

    // Second result has a redirect URL — should be decoded
    expect(result.results[1]!.title).toBe("Example Result 2 (Redirect)");
    expect(result.results[1]!.url).toBe("https://example.com/page2");
  });

  it("handles empty results", () => {
    const html = loadFixture("empty-results.html");
    const result = parseDuckDuckGoHtml(html);

    expect(result.isEmpty).toBe(true);
    expect(result.results).toEqual([]);
    expect(result.hasChallenge).toBe(false);
  });

  it("detects challenge pages", () => {
    const html = loadFixture("challenge-page.html");
    const result = parseDuckDuckGoHtml(html);

    expect(result.hasChallenge).toBe(true);
    expect(result.results).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("detects rate limiting", () => {
    const html = loadFixture("rate-limited.html");
    const result = parseDuckDuckGoHtml(html);

    expect(result.isRateLimited).toBe(true);
    expect(result.results).toEqual([]);
  });

  it("handles varied element structure", () => {
    const html = loadFixture("varied-elements.html");
    const result = parseDuckDuckGoHtml(html);

    expect(result.results.length).toBeGreaterThanOrEqual(1);
    expect(result.results[0]!.title).toContain("Result with a longer title");
  });

  it("handles react-div layout", () => {
    const html = loadFixture("react-div-layout.html");
    const result = parseDuckDuckGoHtml(html);

    expect(result.results.length).toBeGreaterThanOrEqual(1);
  });

  it("handles malformed HTML gracefully", () => {
    const result = parseDuckDuckGoHtml("<html><body><p>Not a search page</p></body></html>");
    expect(result.results).toBeDefined();
    expect(result.hasChallenge).toBe(false);
  });

  it("caps results at 25", () => {
    // Create HTML with many results
    const results = Array.from(
      { length: 30 },
      (_, i) =>
        `<div class="result"><a href="https://example.com/${i}" class="result__a">Result ${i}</a></div>`,
    ).join("\n");
    const html = `<html><body><div class="results">${results}</div></body></html>`;

    const result = parseDuckDuckGoHtml(html);
    expect(result.results.length).toBeLessThanOrEqual(25);
  });
});
