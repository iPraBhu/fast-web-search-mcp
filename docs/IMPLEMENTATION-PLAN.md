# fast-web-search-mcp — Detailed Implementation Plan

This is the operational implementation plan derived from `initial-plan.md`.  
Each phase is designed to be independently testable and committed.

---

## Phase 0: Research and Scaffolding ✅ IN PROGRESS

**Goal:** Project skeleton, .gitignore, npm init, TypeScript config, build pipeline.

### Tasks
- [x] Create `.gitignore`
- [ ] Initialize `package.json` with correct metadata
- [ ] Create `tsconfig.json`
- [ ] Create `tsup.config.ts`
- [ ] Create `eslint.config.js`
- [ ] Create `vitest.config.ts`
- [ ] Install dependencies
- [ ] Verify build compiles
- [ ] Commit

---

## Phase 1: MCP Foundation

**Goal:** MCP server with stdio transport, tool registration, config, logger, graceful shutdown.

### Tasks
- [ ] Create `src/index.ts` with shebang entry point
- [ ] Create `src/server/create-server.ts` — MCP server factory
- [ ] Create `src/server/register-tools.ts` — tool registration
- [ ] Create `src/server/stdio.ts` — stdio transport wrapper
- [ ] Create `src/server/protocol-errors.ts` — MCP error mapping
- [ ] Create `src/config/defaults.ts` — default configuration values
- [ ] Create `src/config/environment.ts` — env var parsing
- [ ] Create `src/config/load-config.ts` — config loader (env + JSON file)
- [ ] Create `src/schemas/config.schema.ts` — Zod config schema
- [ ] Create `src/schemas/search-input.schema.ts` — web_search input
- [ ] Create `src/schemas/fetch-input.schema.ts` — fetch_url input
- [ ] Create `src/schemas/result.schema.ts` — output schemas
- [ ] Create `src/observability/logger.ts` — stderr logger
- [ ] Create `src/tools/web-search.tool.ts` — stub implementation
- [ ] Create `src/utils/abort.ts` — abort signal helpers
- [ ] Create shutdown handler (SIGINT, SIGTERM, stdin close)
- [ ] Add unit tests for schemas, config, logger
- [ ] Verify MCP Inspector lists server + tool
- [ ] Commit

### Exit criteria
- MCP Inspector can connect via stdio
- `tools/list` returns `web_search`
- No output on stdout except MCP protocol
- Startup < 300ms

---

## Phase 2: DuckDuckGo Provider

**Goal:** First working search provider with normalized results.

### Tasks
- [ ] Create `src/http/client.ts` — shared HTTP client wrapper
- [ ] Create `src/http/headers.ts` — standard headers
- [ ] Create `src/http/timeout.ts` — timeout composition
- [ ] Create `src/http/errors.ts` — HTTP error types
- [ ] Create `src/providers/provider.interface.ts` — provider contract
- [ ] Create `src/providers/duckduckgo/duckduckgo.provider.ts`
- [ ] Create `src/providers/duckduckgo/duckduckgo.parser.ts`
- [ ] Create `src/providers/duckduckgo/duckduckgo.mapper.ts`
- [ ] Create DDG HTML fixtures (standard, empty, challenge, rate-limit)
- [ ] Create `src/search/normalize.ts` — result normalization
- [ ] Create `src/search/errors.ts` — search error types
- [ ] Wire `web_search` tool to DuckDuckGo
- [ ] Add unit tests for parser, mapper, normalize
- [ ] Add integration tests with fixture replay
- [ ] Commit

### Exit criteria
- `web_search` returns real results from DuckDuckGo
- Parser handles fixture variations without crashing
- Failures produce structured errors

---

## Phase 3: Orchestrator Protections

**Goal:** Caching, rate limiting, dedup, circuit breaker, coalescing.

### Tasks
- [ ] Create `src/search/provider-registry.ts`
- [ ] Create `src/search/provider-selector.ts`
- [ ] Create `src/cache/cache.interface.ts`
- [ ] Create `src/cache/memory-cache.ts` — LRU cache
- [ ] Create `src/cache/cache-key.ts` — key generation
- [ ] Create `src/cache/no-op-cache.ts`
- [ ] Create `src/search/coalescer.ts` — in-flight dedup
- [ ] Create `src/search/rate-limiter.ts` — per-provider throttle
- [ ] Create `src/search/normalize.ts` — URL canonicalization
- [ ] Create `src/search/deduplicate.ts` — result dedup
- [ ] Create `src/search/rank.ts` — scoring
- [ ] Create `src/search/filters.ts` — domain include/exclude
- [ ] Create `src/search/orchestrator.ts` — full pipeline
- [ ] Create circuit breaker with state tracking
- [ ] Add comprehensive tests for each component
- [ ] Commit

### Exit criteria
- Concurrent identical calls produce one upstream request
- Cache hit < 5ms
- Rate limits and timeouts deterministic
- Deduplication works across domains/URLs

---

## Phase 4: Bing Fallback and Merge Strategy

**Goal:** Second provider with automatic fallback.

### Tasks
- [ ] Create `src/providers/bing/bing.provider.ts`
- [ ] Create `src/providers/bing/bing.parser.ts`
- [ ] Create Bing HTML fixtures
- [ ] Implement fallback strategy in orchestrator
- [ ] Implement optional merge strategy
- [ ] Add provider attempt metadata to output
- [ ] Multi-provider deduplication
- [ ] Add tests
- [ ] Commit

### Exit criteria
- DDG failure → Bing fallback works
- Merge results remain stable
- Provider failures don't crash MCP

---

## Phase 5: `fetch_url`

**Goal:** Safe public webpage content extraction.

### Tasks
- [ ] Create `src/fetch/validate-url.ts` — URL safety + SSRF blocking
- [ ] Create `src/fetch/resolve-host.ts` — DNS resolution + IP validation
- [ ] Create `src/fetch/fetch-page.ts` — HTTP fetch with streaming limits
- [ ] Create `src/fetch/content-types.ts` — MIME handling
- [ ] Create `src/fetch/size-limiter.ts` — streaming byte limits
- [ ] Create `src/fetch/extract-main-content.ts` — Readability integration
- [ ] Create `src/fetch/html-to-markdown.ts` — turndown conversion
- [ ] Create `src/tools/fetch-url.tool.ts`
- [ ] SSRF security tests (localhost, private IPs, link-local, cloud metadata)
- [ ] Redirect chain tests
- [ ] Oversized response tests
- [ ] Commit

### Exit criteria
- Public pages return clean Markdown
- Private/local targets blocked
- Oversized/binary responses rejected
- Redirect validation works

---

## Phase 6: `search_and_fetch`

**Goal:** Combined search + fetch research workflow.

### Tasks
- [ ] Create `src/tools/search-and-fetch.tool.ts`
- [ ] Search candidate selection logic
- [ ] Bounded concurrent fetch (max 3)
- [ ] Total character budget enforcement
- [ ] Partial results on individual failures
- [ ] Untrusted-content warning
- [ ] Tests
- [ ] Commit

### Exit criteria
- One call yields search results + 1-3 cleaned pages
- Individual fetch failures don't fail operation
- Hard timeout works

---

## Phase 7: News Search and Optional Providers

**Goal:** `news_search` tool + Wikipedia + optional SearXNG.

### Tasks
- [ ] Create `src/tools/news-search.tool.ts`
- [ ] Update provider interface for news capability
- [ ] Create `src/providers/wikipedia/wikipedia.provider.ts`
- [ ] Create `src/providers/searxng/searxng.provider.ts`
- [ ] News parsing for DDG + Bing
- [ ] Provider capability negotiation
- [ ] Tests
- [ ] Commit

---

## Phase 8: Packaging and Windows Polish

**Goal:** Production-ready packaging and documentation.

### Tasks
- [ ] Verify npm global install on Windows
- [ ] Create OpenCode config examples
- [ ] Create `docs/CONFIGURATION.md`
- [ ] Create `docs/PROVIDERS.md`
- [ ] Create `docs/SECURITY.md`
- [ ] Create `docs/OPENCODE.md`
- [ ] Create `docs/TROUBLESHOOTING.md`
- [ ] Update README
- [ ] Package validation (publint, attw)
- [ ] Commit

---

## Phase 9: Diagnostics and Final Cleanup

**Goal:** Diagnostics tool, benchmarks, final quality pass.

### Tasks
- [ ] Create `src/tools/diagnostics.tool.ts`
- [ ] Create `scripts/smoke-test.mjs`
- [ ] Create `scripts/benchmark.mjs`
- [ ] Performance test baseline
- [ ] Final security audit
- [ ] Changelog
- [ ] License
- [ ] Final commit

---

## Test Categories

All phases include tests. Test directories:

```
test/
├── unit/           — Pure function tests
├── integration/    — HTTP mock + full pipeline tests  
├── contract/       — MCP protocol compliance tests
├── security/       — SSRF, injection, malformed input tests
├── performance/    — Startup, latency, memory benchmarks
└── fixtures/       — Saved HTML/JSON for deterministic testing
```

---

## Conventions

1. **Never log to stdout** — only stderr or files
2. **TypeScript strict mode** — all files
3. **ESM only** — `"type": "module"` in package.json
4. **Minimal dependencies** — justify every addition
5. **Test before or with implementation** — no untested code
6. **Provider isolation** — one provider change shouldn't affect others
7. **Partial results over total failure** — graceful degradation
8. **No manufactured metadata** — dates, authors, relevance must be real
