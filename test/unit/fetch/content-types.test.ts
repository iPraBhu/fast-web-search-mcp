import { describe, it, expect } from "vitest";
import { classifyContentType } from "../../../src/fetch/content-types.js";

describe("classifyContentType", () => {
  it("classifies HTML", () => {
    const result = classifyContentType("text/html; charset=utf-8");
    expect(result.isSupported).toBe(true);
    expect(result.isText).toBe(true);
    expect(result.isHtml).toBe(true);
  });

  it("classifies plain text", () => {
    const result = classifyContentType("text/plain");
    expect(result.isSupported).toBe(true);
    expect(result.isText).toBe(true);
    expect(result.isHtml).toBe(false);
  });

  it("classifies JSON", () => {
    const result = classifyContentType("application/json");
    expect(result.isSupported).toBe(true);
    expect(result.isText).toBe(true);
    expect(result.isHtml).toBe(false);
  });

  it("rejects PDF", () => {
    const result = classifyContentType("application/pdf");
    expect(result.isSupported).toBe(false);
  });

  it("rejects images", () => {
    expect(classifyContentType("image/png").isSupported).toBe(false);
    expect(classifyContentType("image/jpeg").isSupported).toBe(false);
  });

  it("rejects audio", () => {
    expect(classifyContentType("audio/mpeg").isSupported).toBe(false);
  });

  it("rejects video", () => {
    expect(classifyContentType("video/mp4").isSupported).toBe(false);
  });

  it("rejects executables", () => {
    expect(classifyContentType("application/x-executable").isSupported).toBe(false);
    expect(classifyContentType("application/x-msdownload").isSupported).toBe(false);
  });

  it("handles null content type", () => {
    const result = classifyContentType(null);
    expect(result.isSupported).toBe(true);
    expect(result.isText).toBe(true);
  });

  it("handles content type without charset", () => {
    const result = classifyContentType("text/html");
    expect(result.isSupported).toBe(true);
    expect(result.isHtml).toBe(true);
  });
});
