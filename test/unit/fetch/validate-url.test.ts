import { describe, it, expect } from "vitest";
import { validateUrl } from "../../../src/fetch/validate-url.js";

describe("validateUrl", () => {
  describe("allows valid public URLs", () => {
    it("accepts https URL", () => {
      expect(validateUrl("https://example.com").valid).toBe(true);
    });

    it("accepts http URL", () => {
      expect(validateUrl("http://example.com").valid).toBe(true);
    });

    it("accepts URL with path", () => {
      expect(validateUrl("https://example.com/page/article").valid).toBe(true);
    });

    it("accepts URL with query params", () => {
      expect(validateUrl("https://example.com/page?q=test").valid).toBe(true);
    });
  });

  describe("rejects unsupported schemes", () => {
    it("rejects file://", () => {
      expect(validateUrl("file:///etc/passwd").valid).toBe(false);
    });

    it("rejects ftp://", () => {
      expect(validateUrl("ftp://example.com").valid).toBe(false);
    });

    it("rejects javascript:", () => {
      expect(validateUrl("javascript:alert(1)").valid).toBe(false);
    });

    it("rejects data:", () => {
      expect(validateUrl("data:text/html,<h1>hi</h1>").valid).toBe(false);
    });

    it("rejects ws://", () => {
      expect(validateUrl("ws://example.com").valid).toBe(false);
    });

    it("rejects custom schemes", () => {
      expect(validateUrl("myapp://something").valid).toBe(false);
    });
  });

  describe("blocks private networks (SSRF)", () => {
    it("blocks localhost", () => {
      expect(validateUrl("http://localhost").valid).toBe(false);
      expect(validateUrl("http://localhost:8080").valid).toBe(false);
    });

    it("blocks .localhost", () => {
      expect(validateUrl("http://sub.localhost").valid).toBe(false);
    });

    it("blocks IPv4 loopback", () => {
      expect(validateUrl("http://127.0.0.1").valid).toBe(false);
      expect(validateUrl("http://127.255.255.255").valid).toBe(false);
    });

    it("blocks IPv6 loopback", () => {
      expect(validateUrl("http://[::1]").valid).toBe(false);
    });

    it("blocks private IPv4 ranges", () => {
      expect(validateUrl("http://10.0.0.1").valid).toBe(false);
      expect(validateUrl("http://172.16.0.1").valid).toBe(false);
      expect(validateUrl("http://192.168.1.1").valid).toBe(false);
    });

    it("blocks link-local addresses", () => {
      expect(validateUrl("http://169.254.1.1").valid).toBe(false);
    });

    it("blocks carrier-grade NAT", () => {
      expect(validateUrl("http://100.64.0.1").valid).toBe(false);
    });

    it("blocks cloud metadata IPs", () => {
      expect(validateUrl("http://169.254.169.254").valid).toBe(false);
    });

    it("blocks documentation ranges", () => {
      expect(validateUrl("http://192.0.2.1").valid).toBe(false);
      expect(validateUrl("http://198.51.100.1").valid).toBe(false);
      expect(validateUrl("http://203.0.113.1").valid).toBe(false);
    });
  });

  describe("rejects invalid URLs", () => {
    it("rejects non-URL strings", () => {
      expect(validateUrl("not-a-url").valid).toBe(false);
    });

    it("rejects empty string", () => {
      expect(validateUrl("").valid).toBe(false);
    });
  });

  describe("rejects URLs with credentials", () => {
    it("rejects URL with username", () => {
      expect(validateUrl("https://user@example.com").valid).toBe(false);
    });

    it("rejects URL with username and password", () => {
      expect(validateUrl("https://user:pass@example.com").valid).toBe(false);
    });
  });
});
