import { describe, it, expect } from "vitest";
import { Logger, getLogger, resetLogger } from "../../../src/observability/logger.js";

describe("Logger", () => {
  afterEach(() => {
    resetLogger();
  });

  it("creates logger with default settings", () => {
    const logger = new Logger();
    // Should not throw
    logger.info("test message");
  });

  it("respects log level filtering", () => {
    const logger = new Logger({ level: "error" });
    const written: string[] = [];
    const originalWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string | Uint8Array) => {
      written.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;

    logger.debug("should not appear");
    logger.info("should not appear");
    logger.warn("should not appear");
    logger.error("should appear");

    process.stderr.write = originalWrite;
    expect(written.length).toBe(1);
    expect(written[0]).toContain("should appear");
  });

  it("produces JSON format when configured", () => {
    const logger = new Logger({ level: "debug", format: "json" });
    const written: string[] = [];
    const originalWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string | Uint8Array) => {
      written.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;

    logger.info("test", { key: "value" });

    process.stderr.write = originalWrite;
    expect(written.length).toBe(1);
    const parsed = JSON.parse(written[0]!);
    expect(parsed.level).toBe("info");
    expect(parsed.message).toBe("test");
    expect(parsed.key).toBe("value");
  });

  it("redacts query-like strings when redact is true", () => {
    const logger = new Logger({ level: "debug", redact: true });
    const written: string[] = [];
    const originalWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string | Uint8Array) => {
      written.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;

    logger.info("search", { query: "this is a long query string that should be redacted" });

    process.stderr.write = originalWrite;
    expect(written[0]).toContain("[REDACTED]");
  });

  it("getLogger returns singleton", () => {
    const a = getLogger();
    const b = getLogger();
    expect(a).toBe(b);
  });

  it("resetLogger clears singleton", () => {
    const a = getLogger();
    resetLogger();
    const b = getLogger();
    expect(a).not.toBe(b);
  });
});
