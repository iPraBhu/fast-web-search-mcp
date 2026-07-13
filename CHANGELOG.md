# Changelog

All notable changes to this project will be documented in this file.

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
- Comprehensive test suite (177 tests)
