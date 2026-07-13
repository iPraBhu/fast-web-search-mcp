/**
 * Standard HTTP headers for outgoing requests.
 */

export const DEFAULT_HEADERS: Record<string, string> = {
  Accept: "text/html,application/xhtml+xml,application/json;q=0.9,text/plain;q=0.8",
  "Accept-Language": "en-US,en;q=0.8",
  "Cache-Control": "no-cache",
};

export const USER_AGENT = "fast-web-search-mcp/0.1 (+local-personal-mcp)";

export function getHeaders(customHeaders?: Record<string, string>): Record<string, string> {
  return {
    ...DEFAULT_HEADERS,
    "User-Agent": USER_AGENT,
    ...customHeaders,
  };
}
