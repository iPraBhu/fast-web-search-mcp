import { describe, it, expect } from "vitest";
import { SearxngProvider } from "../../../../src/providers/searxng/searxng.provider.js";

describe("SearxngProvider", () => {
  it("is not configured without URL", () => {
    const provider = new SearxngProvider("");
    expect(provider.isConfigured()).toBe(false);
  });

  it("is configured with valid URL", () => {
    const provider = new SearxngProvider("http://localhost:8888");
    expect(provider.isConfigured()).toBe(true);
  });

  it("is not configured with invalid URL", () => {
    const provider = new SearxngProvider("not-a-url");
    expect(provider.isConfigured()).toBe(false);
  });

  it("has correct id and capabilities", () => {
    const provider = new SearxngProvider("http://localhost:8888");
    expect(provider.id).toBe("searxng");
    expect(provider.capabilities.web).toBe(true);
    expect(provider.capabilities.news).toBe(true);
    expect(provider.capabilities.safeSearch).toBe(true);
    expect(provider.capabilities.siteFilter).toBe(true);
  });

  it("returns warning when not configured", async () => {
    const provider = new SearxngProvider("");
    const result = await provider.search(
      { query: "test", maxResults: 5 },
      { timeoutMs: 5000, safeSearch: "moderate", region: "us-en", language: "en" },
    );
    expect(result.results).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
