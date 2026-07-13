/**
 * Domain utility functions for URL analysis and filtering.
 */

import { URL } from "node:url";

/**
 * Extract registrable domain from a URL.
 * Simple heuristic for v1: uses the last two segments before the TLD for common domains,
 * or the last three for ccTLDs.
 */
export function extractDomain(urlString: string): string {
  try {
    const url = new URL(urlString);
    return url.hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Check if a domain matches a filter domain (exact or subdomain match).
 */
export function domainMatchesFilter(domain: string, filterDomain: string): boolean {
  const normalizedDomain = domain.toLowerCase();
  const normalizedFilter = filterDomain.toLowerCase();
  return normalizedDomain === normalizedFilter || normalizedDomain.endsWith("." + normalizedFilter);
}

/**
 * Check if a domain is in a list of domains.
 */
export function domainInList(domain: string, domains: string[]): boolean {
  return domains.some((d) => domainMatchesFilter(domain, d));
}

/**
 * Remove common tracking parameters from a URL.
 */
const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "utm_cid",
  "gclid",
  "fbclid",
  "mc_cid",
  "mc_eid",
  "msclkid",
  "twclid",
  "li_fat_id",
  "igshid",
  "yclid",
]);

export function removeTrackingParams(urlString: string): string {
  try {
    const url = new URL(urlString);
    const paramsToDelete: string[] = [];
    url.searchParams.forEach((_value, key) => {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        paramsToDelete.push(key);
      }
    });
    for (const key of paramsToDelete) {
      url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return urlString;
  }
}

/**
 * Canonicalize a URL for deduplication purposes.
 */
export function canonicalizeUrl(urlString: string): string {
  try {
    const url = new URL(urlString);

    // Lowercase host
    url.hostname = url.hostname.toLowerCase();

    // Remove fragment
    url.hash = "";

    // Remove default ports
    if ((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443")) {
      url.port = "";
    }

    // Remove trailing slash from path (except root)
    if (url.pathname !== "/" && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }

    // Remove tracking params
    const cleaned = removeTrackingParams(url.toString());

    return cleaned;
  } catch {
    return urlString;
  }
}

// RFC1918 and other private ranges
const PRIVATE_IP_PATTERNS = [
  /^127\./, // Loopback
  /^10\./, // Class A private
  /^172\.(1[6-9]|2\d|3[01])\./, // Class B private
  /^192\.168\./, // Class C private
  /^169\.254\./, // Link-local
  /^0\./, // Current network
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, // Carrier-grade NAT
  /^192\.0\.0\./, // IETF protocol assignments
  /^192\.0\.2\./, // Documentation (TEST-NET-1)
  /^198\.51\.100\./, // Documentation (TEST-NET-2)
  /^203\.0\.113\./, // Documentation (TEST-NET-3)
  /^224\./, // Multicast
  /^240\./, // Reserved
];

const PRIVATE_HOSTS = new Set(["localhost", "localhost.", "*.localhost"]);

/**
 * Check if a hostname is a private/reserved address.
 */
export function isPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();

  // Check exact matches
  if (PRIVATE_HOSTS.has(lower) || lower.endsWith(".localhost")) {
    return true;
  }

  // Check IPv6 loopback
  if (lower === "::1" || lower === "[::1]") {
    return true;
  }

  // Check IPv4 patterns
  for (const pattern of PRIVATE_IP_PATTERNS) {
    if (pattern.test(lower)) {
      return true;
    }
  }

  return false;
}
