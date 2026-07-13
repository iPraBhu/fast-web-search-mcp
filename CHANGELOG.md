# Changelog

All notable changes to this project will be documented in this file.

## [0.1.1] - 2026-07-13

### Fixed

- **SECURITY: IPv6 SSRF bypass** — Added blocking for IPv6 Unique Local Addresses (fc00::/7), link-local (fe80::/10), multicast (ff00::/8), and IPv4-mapped IPv6 addresses (::ffff:127.x, ::ffff:10.x, etc.)
- **SECURITY: Redirect SSRF** — HTTP client now validates redirect targets against private network rules (blocks redirects to localhost, RFC1918, cloud metadata, etc.)
- Removed `types` field from package.json (DTS generation disabled)

### Changed

- Updated test count to 183 (added 6 IPv6 security tests)

## [0.1.0] - 2026-07-13

### Added

- MCP server with stdio transport
- `web_search` tool with DuckDuckGo + Bing fallback
- `news_search` tool for recent news articles
- `fetch_url` tool with SSRF protection and Readability extraction
- `search_and_fetch` combined research workflow
- `diagnostics` tool (disabled by default)
- DuckDuckGo HTML provider adapter
- Bing HTML provider adapter
- Wikipedia REST API provider
- SearXNG optional provider
- In-memory LRU cache with TTL
- Request coalescing for concurrent identical searches
- Per-provider rate limiting with exponential backoff
- Result deduplication and ranking
- Domain include/exclude filters
- URL canonicalization with tracking parameter removal
- Content extraction pipeline (Readability → fallback → Markdown)
- SSRF protection blocking private networks
- Structured error codes
- Environment-based configuration
- Comprehensive test suite (183 tests)
