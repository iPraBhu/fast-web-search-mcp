import { describe, it, expect } from "vitest";
import { generateSearchCacheKey, generateFetchCacheKey } from "../../../src/cache/cache-key.js";

describe("generateSearchCacheKey", () => {
  it("produces deterministic keys", () => {
    const key1 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "hello world",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
    });
    const key2 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "hello world",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
    });
    expect(key1).toBe(key2);
  });

  it("normalizes query whitespace", () => {
    const key1 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "  hello   world  ",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
    });
    const key2 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "hello world",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
    });
    expect(key1).toBe(key2);
  });

  it("sorts domain lists", () => {
    const key1 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "test",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
      includeDomains: ["b.com", "a.com"],
    });
    const key2 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "test",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
      includeDomains: ["a.com", "b.com"],
    });
    expect(key1).toBe(key2);
  });

  it("differentiates different queries", () => {
    const key1 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "cats",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
    });
    const key2 = generateSearchCacheKey({
      toolKind: "web_search",
      query: "dogs",
      maxResults: 10,
      strategy: "fallback",
      region: "us-en",
      language: "en",
      timeRange: "any",
      safeSearch: "moderate",
    });
    expect(key1).not.toBe(key2);
  });
});

describe("generateFetchCacheKey", () => {
  it("produces deterministic keys", () => {
    const key1 = generateFetchCacheKey({
      url: "https://example.com/page",
      output: "markdown",
      maxCharacters: 20_000,
    });
    const key2 = generateFetchCacheKey({
      url: "https://example.com/page",
      output: "markdown",
      maxCharacters: 20_000,
    });
    expect(key1).toBe(key2);
  });

  it("normalizes URLs", () => {
    const key1 = generateFetchCacheKey({
      url: "https://EXAMPLE.COM/page/",
      output: "markdown",
      maxCharacters: 20_000,
    });
    const key2 = generateFetchCacheKey({
      url: "https://example.com/page",
      output: "markdown",
      maxCharacters: 20_000,
    });
    expect(key1).toBe(key2);
  });
});
