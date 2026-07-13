import { describe, it, expect } from "vitest";
import { WikipediaProvider } from "../../../../src/providers/wikipedia/wikipedia.provider.js";

describe("WikipediaProvider", () => {
  const provider = new WikipediaProvider();

  it("has correct id and display name", () => {
    expect(provider.id).toBe("wikipedia");
    expect(provider.displayName).toBe("Wikipedia");
  });

  it("is always configured (no API key needed)", () => {
    expect(provider.isConfigured()).toBe(true);
  });

  it("reports correct capabilities", () => {
    expect(provider.capabilities.web).toBe(false);
    expect(provider.capabilities.news).toBe(false);
    expect(provider.capabilities.language).toBe(true);
    expect(provider.capabilities.timeRange).toBe(false);
    expect(provider.capabilities.safeSearch).toBe(false);
  });
});
