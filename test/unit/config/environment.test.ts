import { describe, it, expect } from "vitest";
import { parseEnvironment } from "../../../src/config/environment.js";

describe("parseEnvironment", () => {
  it("returns defaults when no env vars are set", () => {
    const config = parseEnvironment({});
    expect(config.logLevel).toBe("warn");
    expect(config.logFormat).toBe("text");
    expect(config.redactQueries).toBe(true);
    expect(config.defaultRegion).toBe("us-en");
    expect(config.defaultLanguage).toBe("en");
    expect(config.safeSearch).toBe("moderate");
    expect(config.providers).toEqual(["duckduckgo", "bing", "wikipedia"]);
    expect(config.providerStrategy).toBe("fallback");
    expect(config.searchTimeoutMs).toBe(20_000);
    expect(config.providerTimeoutMs).toBe(10_000);
    expect(config.fetchTimeoutMs).toBe(15_000);
    expect(config.researchTimeoutMs).toBe(45_000);
    expect(config.maxSearchResults).toBe(25);
    expect(config.maxFetchCharacters).toBe(100_000);
    expect(config.cacheEnabled).toBe(true);
    expect(config.diagnosticsEnabled).toBe(false);
  });

  it("parses boolean env vars correctly", () => {
    const config = parseEnvironment({
      FWSMCP_REDACT_QUERIES: "false",
      FWSMCP_CACHE_ENABLED: "0",
      FWSMCP_DIAGNOSTICS_ENABLED: "true",
    });
    expect(config.redactQueries).toBe(false);
    expect(config.cacheEnabled).toBe(false);
    expect(config.diagnosticsEnabled).toBe(true);
  });

  it("parses integer env vars correctly", () => {
    const config = parseEnvironment({
      FWSMCP_SEARCH_TIMEOUT_MS: "30000",
      FWSMCP_MAX_SEARCH_RESULTS: "5",
    });
    expect(config.searchTimeoutMs).toBe(30_000);
    expect(config.maxSearchResults).toBe(5);
  });

  it("falls back to defaults for invalid numeric values", () => {
    const config = parseEnvironment({
      FWSMCP_SEARCH_TIMEOUT_MS: "not-a-number",
    });
    expect(config.searchTimeoutMs).toBe(20_000);
  });

  it("parses comma-separated provider list", () => {
    const config = parseEnvironment({
      FWSMCP_PROVIDERS: "bing,duckduckgo",
    });
    expect(config.providers).toEqual(["bing", "duckduckgo"]);
  });

  it("trims whitespace from provider list", () => {
    const config = parseEnvironment({
      FWSMCP_PROVIDERS: " bing , duckduckgo , ",
    });
    expect(config.providers).toEqual(["bing", "duckduckgo"]);
  });

  it("parses string enum env vars", () => {
    const config = parseEnvironment({
      FWSMCP_LOG_LEVEL: "debug",
      FWSMCP_LOG_FORMAT: "json",
      FWSMCP_SAFE_SEARCH: "strict",
      FWSMCP_PROVIDER_STRATEGY: "merge",
    });
    expect(config.logLevel).toBe("debug");
    expect(config.logFormat).toBe("json");
    expect(config.safeSearch).toBe("strict");
    expect(config.providerStrategy).toBe("merge");
  });

  it("parses global exclude domains", () => {
    const config = parseEnvironment({
      FWSMCP_GLOBAL_EXCLUDE_DOMAINS: "example.com,test.org",
    });
    expect(config.globalExcludeDomains).toEqual(["example.com", "test.org"]);
  });
});
