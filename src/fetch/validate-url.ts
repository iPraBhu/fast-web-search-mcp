/**
 * URL safety validation — blocks private networks, SSRF, and unsupported schemes.
 */

import { isPrivateHost } from "../utils/domains.js";

const ALLOWED_SCHEMES = new Set(["http:", "https:"]);

export interface UrlValidationResult {
  valid: boolean;
  error?: string;
  code?: string;
}

/**
 * Validate a URL for safe fetching.
 * Blocks: non-HTTP schemes, credentials, private networks, localhost.
 */
export function validateUrl(urlString: string): UrlValidationResult {
  let url: URL;
  try {
    url = new URL(urlString);
  } catch {
    return {
      valid: false,
      error: "Invalid URL format",
      code: "INVALID_URL",
    };
  }

  // Check scheme
  if (!ALLOWED_SCHEMES.has(url.protocol)) {
    return {
      valid: false,
      error: `Unsupported scheme: ${url.protocol}`,
      code: "UNSUPPORTED_SCHEME",
    };
  }

  // Check for credentials in URL
  if (url.username || url.password) {
    return {
      valid: false,
      error: "URLs with credentials are not allowed",
      code: "INVALID_URL",
    };
  }

  // Check for private/reserved hosts
  if (isPrivateHost(url.hostname)) {
    return {
      valid: false,
      error: "Private/reserved network addresses are not allowed",
      code: "PRIVATE_NETWORK_BLOCKED",
    };
  }

  return { valid: true };
}
