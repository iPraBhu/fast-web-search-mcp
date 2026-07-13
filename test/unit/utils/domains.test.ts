import { describe, it, expect } from "vitest";
import {
  extractDomain,
  domainMatchesFilter,
  domainInList,
  removeTrackingParams,
  canonicalizeUrl,
  isPrivateHost,
} from "../../../src/utils/domains.js";

describe("extractDomain", () => {
  it("extracts hostname from valid URL", () => {
    expect(extractDomain("https://www.example.com/path")).toBe("www.example.com");
    expect(extractDomain("http://example.com")).toBe("example.com");
  });

  it("returns empty string for invalid URL", () => {
    expect(extractDomain("not-a-url")).toBe("");
  });

  it("lowercases hostname", () => {
    expect(extractDomain("https://EXAMPLE.COM")).toBe("example.com");
  });
});

describe("domainMatchesFilter", () => {
  it("matches exact domain", () => {
    expect(domainMatchesFilter("example.com", "example.com")).toBe(true);
  });

  it("matches subdomain", () => {
    expect(domainMatchesFilter("www.example.com", "example.com")).toBe(true);
    expect(domainMatchesFilter("blog.example.com", "example.com")).toBe(true);
  });

  it("does not match unrelated domain", () => {
    expect(domainMatchesFilter("other.com", "example.com")).toBe(false);
  });

  it("does not match suffix of different domain", () => {
    expect(domainMatchesFilter("notexample.com", "example.com")).toBe(false);
  });

  it("is case-insensitive", () => {
    expect(domainMatchesFilter("WWW.Example.COM", "example.com")).toBe(true);
  });
});

describe("domainInList", () => {
  it("returns true if domain is in list", () => {
    expect(domainInList("example.com", ["example.com", "other.com"])).toBe(true);
  });

  it("returns true for subdomain match", () => {
    expect(domainInList("www.example.com", ["example.com"])).toBe(true);
  });

  it("returns false if not in list", () => {
    expect(domainInList("test.com", ["example.com"])).toBe(false);
  });

  it("returns false for empty list", () => {
    expect(domainInList("example.com", [])).toBe(false);
  });
});

describe("removeTrackingParams", () => {
  it("removes utm parameters", () => {
    const url = "https://example.com/page?utm_source=test&utm_medium=cpc&id=123";
    const result = removeTrackingParams(url);
    expect(result).toBe("https://example.com/page?id=123");
  });

  it("removes gclid", () => {
    const url = "https://example.com/page?gclid=abc123";
    expect(removeTrackingParams(url)).toBe("https://example.com/page");
  });

  it("removes fbclid", () => {
    const url = "https://example.com/page?fbclid=xyz789";
    expect(removeTrackingParams(url)).toBe("https://example.com/page");
  });

  it("preserves non-tracking params", () => {
    const url = "https://example.com/page?q=search&page=2";
    expect(removeTrackingParams(url)).toBe("https://example.com/page?q=search&page=2");
  });

  it("returns original string for invalid URL", () => {
    expect(removeTrackingParams("not-a-url")).toBe("not-a-url");
  });
});

describe("canonicalizeUrl", () => {
  it("lowercases hostname", () => {
    expect(canonicalizeUrl("https://EXAMPLE.COM/page")).toBe("https://example.com/page");
  });

  it("removes fragment", () => {
    expect(canonicalizeUrl("https://example.com/page#section")).toBe("https://example.com/page");
  });

  it("removes default http port", () => {
    expect(canonicalizeUrl("http://example.com:80/page")).toBe("http://example.com/page");
  });

  it("removes default https port", () => {
    expect(canonicalizeUrl("https://example.com:443/page")).toBe("https://example.com/page");
  });

  it("preserves non-default port", () => {
    expect(canonicalizeUrl("https://example.com:8080/page")).toBe("https://example.com:8080/page");
  });

  it("removes trailing slash from non-root path", () => {
    expect(canonicalizeUrl("https://example.com/page/")).toBe("https://example.com/page");
  });

  it("preserves root trailing slash", () => {
    expect(canonicalizeUrl("https://example.com/")).toBe("https://example.com/");
  });

  it("removes tracking parameters", () => {
    expect(
      canonicalizeUrl("https://example.com/page?utm_source=test&id=123"),
    ).toBe("https://example.com/page?id=123");
  });

  it("returns original for invalid URL", () => {
    expect(canonicalizeUrl("not-a-url")).toBe("not-a-url");
  });
});

describe("isPrivateHost", () => {
  it("detects localhost", () => {
    expect(isPrivateHost("localhost")).toBe(true);
    expect(isPrivateHost("localhost.")).toBe(true);
  });

  it("detects IPv4 loopback", () => {
    expect(isPrivateHost("127.0.0.1")).toBe(true);
    expect(isPrivateHost("127.255.255.255")).toBe(true);
  });

  it("detects IPv6 loopback", () => {
    expect(isPrivateHost("::1")).toBe(true);
    expect(isPrivateHost("[::1]")).toBe(true);
  });

  it("detects private RFC1918 ranges", () => {
    expect(isPrivateHost("10.0.0.1")).toBe(true);
    expect(isPrivateHost("172.16.0.1")).toBe(true);
    expect(isPrivateHost("192.168.1.1")).toBe(true);
  });

  it("detects link-local addresses", () => {
    expect(isPrivateHost("169.254.1.1")).toBe(true);
  });

  it("detects carrier-grade NAT", () => {
    expect(isPrivateHost("100.64.0.1")).toBe(true);
    expect(isPrivateHost("100.127.255.255")).toBe(true);
  });

  it("detects IPv6 Unique Local Addresses (ULA)", () => {
    expect(isPrivateHost("fc00::1")).toBe(true);
    expect(isPrivateHost("fd00::1")).toBe(true);
    expect(isPrivateHost("fc12:3456:789a:bcde::1")).toBe(true);
  });

  it("detects IPv6 link-local addresses", () => {
    expect(isPrivateHost("fe80::1")).toBe(true);
    expect(isPrivateHost("fe80::1%eth0")).toBe(true);
    expect(isPrivateHost("febf::1")).toBe(true);
  });

  it("detects IPv6 multicast", () => {
    expect(isPrivateHost("ff02::1")).toBe(true);
    expect(isPrivateHost("ff00::1")).toBe(true);
  });

  it("detects IPv6 unspecified address", () => {
    expect(isPrivateHost("::0")).toBe(true);
    expect(isPrivateHost("0:0:0:0:0:0:0:0")).toBe(true);
  });

  it("detects IPv4-mapped IPv6 private addresses", () => {
    expect(isPrivateHost("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateHost("::ffff:10.0.0.1")).toBe(true);
    expect(isPrivateHost("::ffff:192.168.1.1")).toBe(true);
    expect(isPrivateHost("::ffff:172.16.0.1")).toBe(true);
    expect(isPrivateHost("::ffff:169.254.1.1")).toBe(true);
    expect(isPrivateHost("::ffff:0.0.0.0")).toBe(true);
  });

  it("detects localhost subdomains", () => {
    expect(isPrivateHost("sub.localhost")).toBe(true);
    expect(isPrivateHost("deep.sub.localhost")).toBe(true);
  });

  it("does not flag public IPs", () => {
    expect(isPrivateHost("8.8.8.8")).toBe(false);
    expect(isPrivateHost("1.1.1.1")).toBe(false);
  });

  it("does not flag public hostnames", () => {
    expect(isPrivateHost("example.com")).toBe(false);
    expect(isPrivateHost("google.com")).toBe(false);
  });
});
