import { describe, it, expect } from "vitest";
import { truncateText, normalizeWhitespace, stripHtml } from "../../../src/utils/text.js";

describe("truncateText", () => {
  it("returns original text if under limit", () => {
    const result = truncateText("hello", 100);
    expect(result.text).toBe("hello");
    expect(result.truncated).toBe(false);
  });

  it("truncates text exceeding limit", () => {
    const result = truncateText("hello world this is a long string", 20);
    expect(result.truncated).toBe(true);
    expect(result.text.length).toBeLessThan("hello world this is a long string".length);
  });

  it("tries to break at word boundary", () => {
    const result = truncateText("hello world test", 12);
    expect(result.truncated).toBe(true);
    // It breaks at last space before cutoff (which is at "hello world"), so result is "hello world..."
    expect(result.text).toBe("hello world...");
  });

  it("handles exact length", () => {
    const result = truncateText("12345", 5);
    expect(result.truncated).toBe(false);
  });
});

describe("normalizeWhitespace", () => {
  it("collapses multiple spaces", () => {
    expect(normalizeWhitespace("hello   world")).toBe("hello world");
  });

  it("trims whitespace", () => {
    expect(normalizeWhitespace("  hello  ")).toBe("hello");
  });

  it("collapses newlines and tabs", () => {
    expect(normalizeWhitespace("hello\n\tworld")).toBe("hello world");
  });
});

describe("stripHtml", () => {
  it("removes basic HTML tags", () => {
    expect(stripHtml("<p>Hello <b>World</b></p>")).toBe("Hello World");
  });

  it("decodes HTML entities", () => {
    expect(stripHtml("a &amp; b &lt; c")).toBe("a & b < c");
  });

  it("collapses whitespace", () => {
    expect(stripHtml("<div>  hello   <br>  world  </div>")).toBe("hello world");
  });
});
