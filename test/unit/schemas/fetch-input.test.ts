import { describe, it, expect } from "vitest";
import { FetchUrlInputSchema } from "../../../src/schemas/config.schema.js";

describe("FetchUrlInputSchema", () => {
  it("accepts valid URL with defaults", () => {
    const result = FetchUrlInputSchema.safeParse({ url: "https://example.com" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.url).toBe("https://example.com");
      expect(result.data.output).toBe("markdown");
      expect(result.data.max_characters).toBe(20_000);
      expect(result.data.include_metadata).toBe(true);
      expect(result.data.include_links).toBe(false);
    }
  });

  it("rejects invalid URL", () => {
    expect(FetchUrlInputSchema.safeParse({ url: "not-a-url" }).success).toBe(false);
  });

  it("rejects non-http scheme", () => {
    expect(FetchUrlInputSchema.safeParse({ url: "ftp://example.com" }).success).toBe(false);
  });

  it("accepts both output formats", () => {
    expect(FetchUrlInputSchema.safeParse({ url: "https://example.com", output: "markdown" }).success).toBe(true);
    expect(FetchUrlInputSchema.safeParse({ url: "https://example.com", output: "text" }).success).toBe(true);
  });

  it("rejects invalid output format", () => {
    expect(FetchUrlInputSchema.safeParse({ url: "https://example.com", output: "html" }).success).toBe(false);
  });
});
