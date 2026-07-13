# fast-web-search-mcp — Detailed Implementation Plan

## 1. Purpose

Build a fast, lightweight, fully local, npm-based Model Context Protocol (MCP) server named **`fast-web-search-mcp`** for personal AI agents running on Windows 11.

The server will provide:

- General web search without paid APIs.
- News search where supported by upstream providers.
- Webpage content fetching and clean text/Markdown extraction.
- Search-and-fetch workflows for research agents.
- Consistent, strongly typed results regardless of the upstream search source.
- Provider fallback, deduplication, filtering, caching, retries, throttling, and observability.
- A local `stdio` MCP transport so the process exists only while an MCP client such as OpenCode is using it.
- A dedicated executable/process path that can be excluded from Windscribe VPN using application-level split tunneling.
- A clean provider abstraction so DDGS, SearXNG, paid APIs, or future search sources can be added or removed without changing the MCP tools exposed to agents.

This project is **not** intended to build or maintain an independent web index. It is a lightweight metasearch and content-retrieval gateway over existing public search endpoints or optional configured services.

---

## 2. Primary Design Goals

### 2.1 Functional goals

1. Expose reliable MCP tools for:
   - General web search.
   - News search.
   - URL fetching and extraction.
   - Search followed by fetching selected results.
   - Optional health and diagnostics.
2. Return normalized, structured results suitable for autonomous agents.
3. Support provider fallback without exposing provider-specific complexity to agents.
4. Allow inclusion and exclusion of domains.
5. Support region, language, safe-search, and time-range parameters where providers permit them.
6. Minimize duplicate results.
7. Protect upstream search providers from excessive automated traffic.
8. Allow future support for SearXNG or an API provider through configuration.
9. Work globally in OpenCode through a local MCP configuration.
10. Operate without Docker, WSL, Cloudflare, Redis, a browser runtime, or paid services.

### 2.2 Performance goals

1. Cold MCP startup target: **under 300 ms** on a typical Windows 11 machine, excluding `npx` package resolution.
2. Warm tool-discovery response target: **under 50 ms**.
3. Search orchestration overhead target: **under 50 ms**, excluding network and upstream parsing time.
4. Idle CPU target: effectively **0%**.
5. Initial idle memory target: **under 60 MB RSS**.
6. Avoid initializing provider adapters, cache storage, or HTML parsers until first use.
7. Limit upstream concurrency by default.
8. Reuse outbound HTTP connections within one MCP process.
9. Avoid Chromium/Playwright in the initial release.

These are targets, not contractual guarantees. Network and provider response time will dominate search latency.

### 2.3 Resource goals

The chosen lifecycle is:

```text
OpenCode starts
    → OpenCode launches fast-web-search-mcp over stdio
    → MCP remains idle with negligible CPU when unused
    → MCP performs work only when a tool is called
    → OpenCode exits
    → MCP process exits
```

There will be no Windows service and no persistent listener.

If multiple OpenCode processes are active simultaneously, each may launch its own MCP process. This is preferred over an always-running singleton because the priority is avoiding permanent resource consumption. Shared cross-process caching can be added later if measurements justify it.

### 2.4 Security and privacy goals

1. Bind no network server or listening port in the default mode.
2. Use MCP `stdio` only for the first release.
3. Write protocol messages only to `stdout`.
4. Send logs only to `stderr` or files.
5. Prevent SSRF-style access to local/private network targets through `fetch_url`.
6. Reject unsupported URL schemes.
7. Limit redirects, response size, fetch duration, and decompressed body size.
8. Avoid executing JavaScript from fetched pages.
9. Do not transmit queries to telemetry or analytics services.
10. Keep logs local and redact query/URL details when configured.
11. Make Windscribe exclusion practical through a dedicated Node executable or wrapper.
12. Prefer direct, inspectable HTTP behavior over browser automation.

---

## 3. Explicit Non-Goals for Version 1

Do not implement these in the first release:

- A proprietary or independent search index.
- Full Google-equivalent search quality.
- Browser automation.
- JavaScript rendering.
- CAPTCHA solving.
- Proxy rotation.
- Residential proxy services.
- Automated account login.
- Circumvention of anti-bot controls.
- Vector databases.
- Embeddings.
- LLM summarization inside the MCP server.
- A persistent HTTP MCP endpoint.
- Redis or another external cache.
- A GUI.
- A Windows background service.
- Cloud hosting.
- Image downloading.
- Deep recursive crawling.
- Website mirroring.
- Search result scraping at abusive request rates.
- Automatic use of random public SearXNG instances.

---

## 4. Recommended Technical Stack

### 4.1 Runtime

- **Node.js 22 LTS or newer**
- npm as the package manager.
- TypeScript with ESM modules.
- Minimum runtime enforced through `package.json` `engines`.

Rationale:

- Node includes a mature built-in `fetch` implementation powered by Undici.
- TypeScript provides safer schemas and easier provider contracts.
- Node has low startup overhead for this workload.
- The official MCP TypeScript SDK supports `stdio`.
- npm packaging makes global and local execution straightforward.

### 4.2 Core dependencies

Use the fewest dependencies possible.

#### Required runtime dependencies

- `@modelcontextprotocol/sdk`
  - Official MCP TypeScript SDK.
  - Provides MCP server and stdio transport.
- `zod`
  - Input schemas and runtime validation.
  - Confirm whether the SDK's current version already expects Zod as a peer dependency.
- `cheerio`
  - HTML parsing for search results and generic fallback extraction.
- `@mozilla/readability`
  - Main article extraction.
- `linkedom`
  - Lightweight DOM implementation usable by Readability.
- `turndown`
  - HTML-to-Markdown conversion.
- `tldts`
  - Domain and registrable-domain parsing.
- `p-limit`
  - Small concurrency limiter, unless implemented internally.
- `lru-cache`
  - In-memory bounded cache, unless a minimal custom LRU is preferred.

#### Optional runtime dependencies

- `undici`
  - Install only if advanced connection pooling, custom dispatchers, proxy control, or lower-level request APIs are needed beyond Node's built-in `fetch`.
  - Initial implementation can use built-in `fetch` and add Undici explicitly after benchmarks.
- `better-sqlite3`
  - Do **not** include in the first version unless persistent caching is required.
  - It introduces a native module, installation complexity, and packaging considerations on Windows.
- `robots-parser`
  - Optional if implementing a robots-awareness policy.
- `iconv-lite`
  - Optional fallback for legacy encodings.
- `pino`
  - Optional structured logger. A tiny internal logger is sufficient initially.

### 4.3 Development dependencies

- `typescript`
- `tsx`
- `vitest`
- `@vitest/coverage-v8`
- `eslint`
- `@eslint/js`
- `typescript-eslint`
- `prettier`
- `tsup`
- `publint`
- `@arethetypeswrong/cli`
- `cross-env`
- `npm-run-all2` or simple npm scripts
- `msw` or `undici` mock utilities for deterministic HTTP tests
- `nock` only if needed; prefer modern fetch-compatible mocking
- MCP Inspector tooling as recommended by the MCP project

### 4.4 Why no DDGS dependency by default

DDGS is Python-based. Making it a required backend would:

- Require Python.
- Add a second runtime.
- Complicate Windows installation.
- Require process spawning or a local API.
- Make Windscribe process routing less obvious.
- Increase startup and deployment complexity.

Instead, implement native TypeScript provider adapters. Add an optional DDGS adapter later if its breadth is valuable.

---

## 5. High-Level Architecture

```text
┌────────────────────────────────────────────────────────────┐
│                    OpenCode / Agent                         │
└─────────────────────────────┬──────────────────────────────┘
                              │ MCP over stdio
                              ▼
┌────────────────────────────────────────────────────────────┐
│                  fast-web-search-mcp                        │
│                                                            │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ MCP Tool Layer                                       │  │
│  │ web_search | news_search | fetch_url | search_fetch  │  │
│  └───────────────────────────┬──────────────────────────┘  │
│                              ▼                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Search Orchestrator                                  │  │
│  │ validation | timeout | cache | coalescing | fallback │  │
│  │ normalization | filtering | dedupe | ranking         │  │
│  └───────────────┬──────────────────────────┬───────────┘  │
│                  ▼                          ▼              │
│  ┌────────────────────────┐   ┌─────────────────────────┐  │
│  │ Provider Registry      │   │ Content Fetch Pipeline  │  │
│  │ - DuckDuckGo adapter   │   │ URL safety              │  │
│  │ - Bing adapter         │   │ HTTP fetch              │  │
│  │ - Brave web adapter    │   │ content-type handling   │  │
│  │ - Mojeek adapter       │   │ Readability extraction  │  │
│  │ - Wikipedia adapter    │   │ Markdown conversion     │  │
│  │ - SearXNG optional     │   │ truncation              │  │
│  └───────────────┬────────┘   └─────────────────────────┘  │
│                  ▼                                         │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ HTTP Client                                          │  │
│  │ connection reuse | headers | redirects | timeouts    │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────┘
```

---

## 6. Project Structure

Recommended repository structure:

```text
fast-web-search-mcp/
├─ src/
│  ├─ index.ts
│  ├─ server/
│  │  ├─ create-server.ts
│  │  ├─ register-tools.ts
│  │  ├─ stdio.ts
│  │  └─ protocol-errors.ts
│  ├─ tools/
│  │  ├─ web-search.tool.ts
│  │  ├─ news-search.tool.ts
│  │  ├─ fetch-url.tool.ts
│  │  ├─ search-and-fetch.tool.ts
│  │  └─ diagnostics.tool.ts
│  ├─ schemas/
│  │  ├─ search-input.schema.ts
│  │  ├─ fetch-input.schema.ts
│  │  ├─ result.schema.ts
│  │  └─ config.schema.ts
│  ├─ search/
│  │  ├─ orchestrator.ts
│  │  ├─ provider-registry.ts
│  │  ├─ provider-selector.ts
│  │  ├─ normalize.ts
│  │  ├─ deduplicate.ts
│  │  ├─ rank.ts
│  │  ├─ filters.ts
│  │  ├─ coalescer.ts
│  │  ├─ rate-limiter.ts
│  │  └─ errors.ts
│  ├─ providers/
│  │  ├─ provider.interface.ts
│  │  ├─ duckduckgo/
│  │  │  ├─ duckduckgo.provider.ts
│  │  │  ├─ duckduckgo.parser.ts
│  │  │  ├─ duckduckgo.mapper.ts
│  │  │  └─ fixtures/
│  │  ├─ bing/
│  │  │  ├─ bing.provider.ts
│  │  │  ├─ bing.parser.ts
│  │  │  └─ fixtures/
│  │  ├─ brave/
│  │  │  ├─ brave.provider.ts
│  │  │  ├─ brave.parser.ts
│  │  │  └─ fixtures/
│  │  ├─ mojeek/
│  │  │  ├─ mojeek.provider.ts
│  │  │  ├─ mojeek.parser.ts
│  │  │  └─ fixtures/
│  │  ├─ wikipedia/
│  │  │  └─ wikipedia.provider.ts
│  │  └─ searxng/
│  │     └─ searxng.provider.ts
│  ├─ fetch/
│  │  ├─ fetch-page.ts
│  │  ├─ validate-url.ts
│  │  ├─ resolve-host.ts
│  │  ├─ extract-main-content.ts
│  │  ├─ html-to-markdown.ts
│  │  ├─ content-types.ts
│  │  └─ size-limiter.ts
│  ├─ cache/
│  │  ├─ cache.interface.ts
│  │  ├─ memory-cache.ts
│  │  ├─ cache-key.ts
│  │  └─ no-op-cache.ts
│  ├─ config/
│  │  ├─ load-config.ts
│  │  ├─ defaults.ts
│  │  └─ environment.ts
│  ├─ http/
│  │  ├─ client.ts
│  │  ├─ headers.ts
│  │  ├─ timeout.ts
│  │  └─ errors.ts
│  ├─ observability/
│  │  ├─ logger.ts
│  │  ├─ metrics.ts
│  │  └─ redaction.ts
│  └─ utils/
│     ├─ abort.ts
│     ├─ domains.ts
│     ├─ dates.ts
│     ├─ text.ts
│     └─ async.ts
├─ test/
│  ├─ unit/
│  ├─ integration/
│  ├─ contract/
│  ├─ security/
│  ├─ performance/
│  └─ fixtures/
├─ scripts/
│  ├─ smoke-test.mjs
│  ├─ inspect-mcp.mjs
│  └─ benchmark.mjs
├─ docs/
│  ├─ CONFIGURATION.md
│  ├─ PROVIDERS.md
│  ├─ SECURITY.md
│  ├─ OPENCODE.md
│  ├─ TROUBLESHOOTING.md
│  └─ CONTRIBUTING_PROVIDER.md
├─ examples/
│  ├─ opencode.json
│  └─ config.example.json
├─ .github/
│  └─ workflows/
│     ├─ ci.yml
│     └─ release.yml
├─ package.json
├─ package-lock.json
├─ tsconfig.json
├─ tsup.config.ts
├─ eslint.config.js
├─ vitest.config.ts
├─ README.md
├─ LICENSE
├─ CHANGELOG.md
└─ plan.md
```

Keep provider-specific parsing isolated. A provider HTML change should not affect the orchestrator or MCP tool layer.

---

## 7. MCP Transport and Lifecycle

### 7.1 Default transport

Use the official MCP TypeScript SDK with `StdioServerTransport`.

Rules:

- `stdout` is reserved exclusively for MCP protocol messages.
- All diagnostics go to `stderr`.
- Never use `console.log`.
- Use a logger that writes to `console.error` or `process.stderr.write`.
- Install process-level handlers for graceful shutdown.
- Do not keep timers alive unnecessarily.
- Call `unref()` on maintenance timers if any exist.
- Avoid file watchers in production.
- Do not start an HTTP listener.

### 7.2 Process shutdown handling

Handle:

- `SIGINT`
- `SIGTERM`
- stdin close/end
- uncaught exceptions
- unhandled promise rejections

Shutdown steps:

1. Stop accepting new tool calls.
2. Abort active HTTP requests.
3. Wait briefly for current operations or cancel them.
4. Flush logs.
5. Close cache resources if applicable.
6. Exit with a meaningful code.

### 7.3 Lazy initialization

At startup, initialize only:

- Configuration.
- Logger.
- MCP server.
- Tool schemas.
- Small provider metadata registry.

Initialize on first tool invocation:

- HTTP dispatcher or pool.
- HTML parser path.
- Readability DOM implementation.
- Provider-specific modules.
- Cache cleanup timer.
- Optional persistent cache.

Dynamic import example:

```ts
const loadReadability = async () => {
  const [{ Readability }, { parseHTML }] = await Promise.all([
    import("@mozilla/readability"),
    import("linkedom"),
  ]);

  return { Readability, parseHTML };
};
```

Use lazy imports only where they measurably improve startup. Do not overcomplicate code before benchmarking.

---

## 8. MCP Tools

Expose a small, focused tool set. Too many overlapping tools confuse agents.

### 8.1 `web_search`

Purpose:

Search the general web and return normalized result metadata.

Input schema:

```ts
{
  query: string;                    // required, 1–500 characters
  max_results?: number;            // default 10, min 1, max 25
  providers?: string[];             // optional preferred providers
  strategy?: "fallback" | "merge";  // default "fallback"
  region?: string;                  // default "us-en"
  language?: string;                // default "en"
  time_range?: "day" | "week" | "month" | "year" | "any";
  safe_search?: "off" | "moderate" | "strict";
  include_domains?: string[];       // max 20
  exclude_domains?: string[];       // max 50
  deduplicate?: boolean;            // default true
  timeout_ms?: number;              // bounded by server config
}
```

Output:

```ts
{
  query: string;
  results: SearchResult[];
  provider_attempts: ProviderAttempt[];
  cached: boolean;
  partial: boolean;
  warnings: string[];
  duration_ms: number;
}
```

Normalized `SearchResult`:

```ts
{
  position: number;
  title: string;
  url: string;
  display_url?: string;
  snippet?: string;
  provider: string;
  source_type: "web" | "news" | "reference";
  published_at?: string;
  crawled_at?: string;
  language?: string;
  domain: string;
  score?: number;
}
```

### 8.2 `news_search`

Purpose:

Search for recent news with a date-sensitive result schema.

Input:

```ts
{
  query: string;
  max_results?: number;
  providers?: string[];
  region?: string;
  language?: string;
  time_range?: "day" | "week" | "month";
  include_domains?: string[];
  exclude_domains?: string[];
  timeout_ms?: number;
}
```

Output should prioritize:

- Publisher.
- Publication time when available.
- URL.
- Headline.
- Snippet.
- Provider.
- Explicit warning when dates are unavailable or inferred.

Do not invent dates.

### 8.3 `fetch_url`

Purpose:

Fetch one public HTTP(S) URL and return extracted content.

Input:

```ts
{
  url: string;
  output?: "markdown" | "text";
  max_characters?: number;       // default 20,000; hard max 100,000
  include_metadata?: boolean;    // default true
  include_links?: boolean;       // default false
  timeout_ms?: number;
}
```

Output:

```ts
{
  requested_url: string;
  final_url: string;
  title?: string;
  byline?: string;
  site_name?: string;
  published_at?: string;
  content_type: string;
  content: string;
  truncated: boolean;
  character_count: number;
  fetched_at: string;
  warnings: string[];
}
```

Version 1 supported response types:

- `text/html`
- `text/plain`
- `application/json`, returned as formatted/truncated text
- XML optionally treated as text

Version 1 should reject or return metadata-only for:

- PDFs
- Images
- Audio
- Video
- Archives
- Executables
- Unknown binary types

PDF extraction can be added later through an optional adapter.

### 8.4 `search_and_fetch`

Purpose:

One call for agent research: search, rank, and fetch the best few pages.

Input:

```ts
{
  query: string;
  search_results?: number;       // default 8, max 20
  fetch_results?: number;        // default 3, max 5
  providers?: string[];
  strategy?: "fallback" | "merge";
  region?: string;
  language?: string;
  time_range?: "day" | "week" | "month" | "year" | "any";
  include_domains?: string[];
  exclude_domains?: string[];
  max_characters_per_page?: number;
  total_character_budget?: number;
  timeout_ms?: number;
}
```

Behavior:

1. Execute web search.
2. Normalize and deduplicate.
3. Filter unsafe or unsupported URLs.
4. Select fetch candidates.
5. Fetch with bounded concurrency.
6. Extract main content.
7. Respect total character budget.
8. Return partial results if some fetches fail.

Output:

```ts
{
  query: string;
  search_results: SearchResult[];
  pages: FetchedPage[];
  failures: FetchFailure[];
  partial: boolean;
  duration_ms: number;
}
```

### 8.5 `diagnostics` — optional and disabled by default

Purpose:

Return non-sensitive server diagnostics.

Possible fields:

- Version.
- Node version.
- Enabled providers.
- Cache mode.
- Configured limits.
- Current in-memory cache entry count.
- Active request count.

Do not return:

- Environment secrets.
- Full filesystem paths unless explicitly enabled.
- Search history.
- Public IP.
- Machine identifiers.

---

## 9. Provider Abstraction

### 9.1 Provider contract

```ts
export interface SearchProvider {
  readonly id: string;
  readonly displayName: string;
  readonly capabilities: ProviderCapabilities;

  isConfigured(context: ProviderContext): boolean;

  search(
    request: ProviderSearchRequest,
    context: ProviderContext,
  ): Promise<ProviderSearchResponse>;
}
```

Capabilities:

```ts
export interface ProviderCapabilities {
  web: boolean;
  news: boolean;
  images: boolean;
  timeRange: boolean;
  region: boolean;
  language: boolean;
  safeSearch: boolean;
  siteFilter: boolean;
}
```

Provider search response:

```ts
export interface ProviderSearchResponse {
  provider: string;
  results: RawSearchResult[];
  durationMs: number;
  warnings: string[];
  metadata?: Record<string, unknown>;
}
```

### 9.2 Adapter responsibilities

Each provider adapter must:

1. Translate normalized input into provider-specific request parameters.
2. Use the shared HTTP client.
3. Parse the provider response.
4. Return raw but structurally valid results.
5. Report unsupported options through warnings.
6. Distinguish:
   - Timeout.
   - Rate limit.
   - CAPTCHA or bot challenge.
   - Parse failure.
   - Upstream 4xx.
   - Upstream 5xx.
   - Empty valid result.
7. Never perform global fallback itself.
8. Never directly write to stdout.
9. Include fixture-based parser tests.

### 9.3 Initial providers

#### Phase 1 providers

1. **DuckDuckGo HTML/lightweight endpoint adapter**
   - Primary initial provider.
   - Low implementation complexity.
   - Parse result title, target URL, and snippet.
   - Resolve redirect-wrapper URLs to destination URLs.
   - Detect bot/challenge pages.

2. **Bing HTML adapter**
   - Secondary fallback.
   - Good general coverage.
   - Parse standard web-result blocks.
   - Make parsing resilient to optional DOM fields.

3. **Wikipedia/OpenSearch or REST adapter**
   - Reference fallback, not a replacement for general web search.
   - Useful for stable entity and concept lookup.
   - Use a documented API endpoint where possible.

#### Phase 2 providers

4. **Brave public web adapter**
   - Add only after confirming a stable no-key endpoint that is appropriate for automated personal use.
   - If the public interface is unstable, omit it rather than adding brittle scraping.

5. **Mojeek adapter**
   - Independent search source.
   - Useful as fallback if accessible reliably.

6. **Optional SearXNG adapter**
   - Activated only when `SEARXNG_URL` is configured.
   - Query one explicitly configured personal instance.
   - Never discover or rotate public instances automatically.
   - Prefer JSON response format.

#### Optional compatibility adapter

7. **DDGS subprocess/API adapter**
   - Optional and disabled by default.
   - Useful only if users install DDGS separately.
   - Not included in the core package.
   - Must have a strict timeout and normalized output.
   - Document that it adds Python as an external prerequisite.

### 9.4 Provider fallback strategy

Default strategy: `fallback`.

```text
DuckDuckGo
  ├─ success with enough results → return
  ├─ success with too few results → optionally supplement with Bing
  └─ failure/rate limit/challenge → Bing
       ├─ success → return
       └─ failure → optional Mojeek / SearXNG / Wikipedia
```

Do not contact every provider for every query by default. This:

- Reduces network traffic.
- Improves latency.
- Reduces rate-limit risk.
- Preserves user privacy.
- Keeps parsing and deduplication simple.

Alternative strategy: `merge`.

- Query up to a configured maximum of two providers concurrently.
- Merge, normalize, deduplicate, and rerank.
- Intended for high-recall research.
- Disabled or bounded by default.

### 9.5 Provider health

Maintain process-local provider state:

```ts
{
  consecutiveFailures: number;
  lastFailureAt?: number;
  circuitOpenUntil?: number;
  lastSuccessAt?: number;
  averageLatencyMs?: number;
}
```

Circuit breaker recommendation:

- Open after 3 consecutive qualifying failures.
- Initial cooldown: 60 seconds.
- Increase cooldown up to 10 minutes.
- Do not open for a valid zero-result response.
- Allow one probe after cooldown.
- State is in memory and disappears when MCP exits.

---

## 10. Search Orchestration

### 10.1 Request flow

```text
Validate input
→ canonicalize request
→ check cache
→ coalesce identical in-flight request
→ select provider(s)
→ enforce global/provider throttles
→ execute with abort timeout
→ classify provider response
→ normalize results
→ clean URLs
→ apply domain filters
→ deduplicate
→ rank
→ cap result count
→ cache successful/partial response
→ return structured MCP result
```

### 10.2 Query normalization

For cache keys only:

- Trim outer whitespace.
- Collapse repeated whitespace.
- Normalize Unicode.
- Lowercase only where semantically safe.
- Preserve quoted phrases and search operators.
- Sort domain lists.
- Normalize region and language codes.
- Include provider strategy and time range in cache key.

Do not aggressively rewrite user queries before sending them upstream.

### 10.3 Domain filters

`include_domains` behavior:

- Results must match one of the specified registrable domains or subdomains.
- Prefer provider-supported site filters where available.
- Always apply a post-filter as enforcement.

`exclude_domains` behavior:

- Remove matching domain and subdomains.
- Apply after URL canonicalization.
- Support configured global exclusions.
- Return a warning if filtering leaves no results.

### 10.4 URL canonicalization

For deduplication:

- Lowercase host.
- Remove URL fragments.
- Remove default ports.
- Normalize trailing slash.
- Remove known tracking parameters:
  - `utm_*`
  - `gclid`
  - `fbclid`
  - `mc_cid`
  - `mc_eid`
- Preserve parameters that may identify actual content.
- Resolve provider redirect URLs.
- Do not make a network request solely to canonicalize every result.

Keep both:

- Original URL for debugging if needed.
- Canonical URL for deduplication.
- Final cleaned URL returned to agents.

### 10.5 Deduplication

Deduplication hierarchy:

1. Exact canonical URL.
2. Same registrable domain plus normalized path.
3. Near-identical normalized title with same domain.
4. Optional content fingerprint only after fetching pages.

When duplicates exist:

- Prefer the result with richer metadata.
- Prefer direct URLs over redirect wrappers.
- Preserve list of providers in internal metadata.
- Return the provider that supplied the retained result; optionally include `also_seen_in`.

### 10.6 Ranking

Keep ranking explainable and conservative.

Base inputs:

- Upstream rank.
- Provider reliability weight.
- Exact domain match for include filters.
- Freshness when a valid publication date exists.
- Result metadata completeness.
- Duplicate support from another provider.
- Penalty for malformed, tracking-heavy, or low-information URLs.

Do not claim semantic relevance beyond what the upstream provider supplies.

Suggested score:

```text
score =
  upstream_rank_score
  + provider_weight
  + domain_match_bonus
  + verified_freshness_bonus
  + metadata_quality_bonus
  + multi_provider_bonus
  - url_quality_penalty
```

Keep scoring constants in configuration and covered by tests.

### 10.7 Partial result policy

Return useful partial output instead of failing the whole tool when:

- One provider fails but another succeeds.
- Some pages fail during `search_and_fetch`.
- Dates are missing.
- Fewer results are available than requested.
- A page exceeds size limits.
- Some optional extraction metadata is unavailable.

Set:

```json
{
  "partial": true,
  "warnings": ["..."]
}
```

Throw a tool-level error only when no meaningful result can be returned.

---

## 11. HTTP Client Design

### 11.1 Initial approach

Use Node's built-in `fetch` with:

- `AbortSignal.timeout()` or a composed abort controller.
- Explicit redirect policy.
- Shared, realistic but honest headers.
- Accept-Encoding handled by runtime.
- Response stream size limits.
- Per-request and total-operation deadlines.

### 11.2 Headers

Use a stable user-agent identifying the project without pretending to be a specific browser unless a provider genuinely requires browser-compatible markup.

Example:

```text
fast-web-search-mcp/0.1 (+local-personal-mcp)
```

Some public search HTML endpoints may serve unusable markup to non-browser agents. If a browser-like user-agent is necessary, document it and keep it configurable. Do not rotate user agents to evade controls.

Common headers:

```http
Accept: text/html,application/xhtml+xml,application/json;q=0.9,text/plain;q=0.8
Accept-Language: en-US,en;q=0.8
Cache-Control: no-cache
```

### 11.3 Timeouts

Recommended defaults:

- DNS + connection + headers are bounded by total fetch timeout.
- Provider request timeout: 10 seconds.
- Page fetch timeout: 15 seconds.
- Entire `web_search`: 20 seconds hard maximum.
- Entire `search_and_fetch`: 45 seconds hard maximum.
- Agent-provided timeout can lower but not exceed configured server maximum.

### 11.4 Redirect handling

- Maximum 5 redirects.
- Validate every redirect destination against SSRF policy.
- Reject protocol changes to unsupported schemes.
- Detect loops.
- Preserve final URL.

Built-in fetch auto-redirect does not allow validation at each redirect in all desired ways. Consider manual redirect mode for `fetch_url`.

### 11.5 Response size limits

Apply limits while streaming, not after fully buffering.

Suggested defaults:

- Search HTML: 3 MB compressed/decompressed body limit.
- Fetched HTML: 8 MB body limit.
- JSON/text: 4 MB.
- Extracted output: configurable character limit.
- Abort when limit is crossed.

Protect against decompression bombs through decompressed stream accounting where the runtime permits.

### 11.6 Retry policy

Retry at most once for:

- Network reset.
- Transient DNS error.
- HTTP 502, 503, or 504.
- Explicit 429 only when a short `Retry-After` is present and total deadline permits.

Do not retry:

- 400, 401, 403.
- CAPTCHA/challenge pages.
- Parse failures without changing provider.
- Invalid URLs.
- SSRF rejection.

Use jittered backoff:

```text
base 250 ms + random 0–250 ms
```

Provider fallback is usually better than repeated calls to the same provider.

---

## 12. Rate Limiting and Concurrency

### 12.1 Defaults

- Maximum concurrent search provider calls: 2.
- Maximum concurrent page fetches: 3.
- Maximum total active outbound requests: 4.
- Minimum interval per provider:
  - DuckDuckGo: 1.5 seconds.
  - Bing: 1.5 seconds.
  - Others configurable.
- Queue length maximum: 20.
- Reject excess work with a structured busy error.

### 12.2 Token bucket or leaky bucket

Implement a simple per-provider scheduler:

```ts
interface ProviderThrottle {
  acquire(signal?: AbortSignal): Promise<void>;
  reportRateLimited(retryAfterMs?: number): void;
  reportSuccess(): void;
}
```

Requirements:

- Fair request ordering.
- Cancellation while waiting.
- No unbounded arrays.
- Timer handles should not unnecessarily keep process alive.
- Dynamic cooldown on 429/challenge responses.

### 12.3 In-flight request coalescing

When identical searches arrive at the same time:

```text
Request A ─┐
Request B ─┼→ one upstream search → shared normalized result
Request C ─┘
```

Map canonical cache key to a shared promise.

Rules:

- Remove map entry in `finally`.
- Return immutable or cloned responses to callers.
- One caller cancellation must not cancel the shared upstream request if other callers remain.
- Keep implementation simple in version 1; cancellation reference counting may be deferred.

---

## 13. Caching Strategy

### 13.1 Version 1: bounded memory cache

Use an LRU cache.

Recommended defaults:

- Maximum 250 search entries.
- Maximum approximate cache memory: 20 MB.
- Search TTL: 15 minutes.
- News TTL: 5 minutes.
- Page content TTL: 30 minutes.
- Negative/no-result TTL: 60 seconds.
- Provider errors are not cached, except short circuit-breaker state.
- Cache exists only for the lifetime of the MCP process.

Advantages:

- No native dependency.
- No disk writes.
- No cleanup across versions.
- No private history after process exits.
- Fast.

### 13.2 Optional future persistent cache

Add only if repeated MCP restarts create measurable waste.

Options:

1. JSON/NDJSON cache:
   - Simple.
   - Poor concurrency and expiry behavior.

2. SQLite:
   - Best long-term choice.
   - Use Node's stable built-in SQLite API if available and production-ready for the selected minimum Node version.
   - Otherwise use `better-sqlite3`.

Persistent cache requirements:

- Disabled by default.
- Size limit.
- TTL cleanup.
- Schema version.
- WAL mode if multiple processes may access it.
- Busy timeout.
- Privacy documentation.
- User command to clear cache.
- Never store fetched page content unless explicitly enabled.

### 13.3 Cache key contents

Search key includes:

- Tool kind.
- Normalized query.
- Result count.
- Providers and strategy.
- Region.
- Language.
- Time range.
- Safe search.
- Include/exclude domains.
- Relevant provider configuration version.

Fetch key includes:

- Canonical URL.
- Output type.
- Extraction version.
- Character limit if response truncation affects stored output.

---

## 14. Page Fetching and Extraction

### 14.1 URL safety validation

Allow only:

- `http:`
- `https:`

Reject:

- `file:`
- `ftp:`
- `data:`
- `javascript:`
- `blob:`
- `ws:`
- `wss:`
- custom schemes

Reject credentials embedded in URLs unless explicitly allowed—which should remain false.

Reject or block:

- `localhost`
- `.localhost`
- IPv4 loopback
- IPv6 loopback
- Link-local IPs
- Private RFC1918 IPv4 ranges
- Carrier-grade NAT range
- Cloud metadata IPs
- Unique local IPv6
- Multicast and unspecified addresses
- Local Windows machine names where resolvable

### 14.2 DNS rebinding protection

Before connection:

1. Resolve hostname.
2. Validate every returned IP.
3. Reject if any resolved address is prohibited, or use a policy requiring the selected destination to be public.
4. Revalidate redirect destinations.
5. Ideally pin the connection to the validated address while preserving TLS SNI/Host.

Node built-in fetch makes strict DNS pinning harder. For robust SSRF protection, use Undici with a custom connector/lookup function in a later security-hardening phase.

Until pinning is implemented:

- Clearly mark `fetch_url` as public-web only.
- Perform pre-resolution checks.
- Validate redirects manually.
- Test DNS-rebinding limitations.
- Do not expose the MCP remotely.

The local stdio-only threat model reduces, but does not eliminate, risk because agents can still be induced to fetch malicious URLs.

### 14.3 HTML extraction pipeline

```text
Fetch response
→ validate status/content type
→ read under size limit
→ determine encoding
→ parse DOM
→ remove scripts/styles/forms/nav noise
→ Readability extraction
→ fallback extraction when Readability fails
→ sanitize HTML
→ convert to Markdown or text
→ normalize whitespace
→ truncate to character budget
→ return metadata
```

### 14.4 Extraction fallback hierarchy

1. Mozilla Readability article content.
2. `<main>`.
3. `<article>`.
4. Best content container based on text density.
5. Body text fallback.

Metadata extraction:

- `<title>`
- Open Graph title/site name.
- `meta[name=author]`
- `meta[property=article:published_time]`
- JSON-LD `datePublished`, only when valid.
- Canonical link.

Do not infer dates from arbitrary page text in version 1.

### 14.5 Sanitization

Remove:

- Scripts.
- Styles.
- Forms.
- Iframes.
- Event-handler attributes.
- Hidden elements where detectable.
- Tracking pixels.
- SVG scripts or active content.

Because output is text/Markdown rather than rendered HTML, the main goal is clean content and avoiding malicious prompt-like metadata pollution where possible.

### 14.6 Prompt injection handling

The MCP cannot reliably determine whether webpage text is malicious instructions. It should:

- Clearly label fetched content as untrusted external content.
- Return source URL and metadata.
- Avoid concatenating source text with MCP-level instructions.
- Optionally wrap content in a structured field rather than prose.
- Add a warning:
  - `"External webpage content is untrusted and may contain instructions intended for AI systems."`
- Never execute instructions found in page content.
- Leave policy decisions to the consuming agent.

---

## 15. Configuration

### 15.1 Configuration precedence

1. Explicit CLI options.
2. Environment variables.
3. Optional JSON configuration file.
4. Built-in defaults.

Avoid YAML in version 1 to prevent another parser dependency.

### 15.2 Recommended environment variables

```text
FWSMCP_LOG_LEVEL=info
FWSMCP_LOG_FORMAT=text
FWSMCP_REDACT_QUERIES=true

FWSMCP_DEFAULT_REGION=us-en
FWSMCP_DEFAULT_LANGUAGE=en
FWSMCP_SAFE_SEARCH=moderate

FWSMCP_PROVIDERS=duckduckgo,bing,wikipedia
FWSMCP_PROVIDER_STRATEGY=fallback

FWSMCP_SEARCH_TIMEOUT_MS=20000
FWSMCP_PROVIDER_TIMEOUT_MS=10000
FWSMCP_FETCH_TIMEOUT_MS=15000
FWSMCP_RESEARCH_TIMEOUT_MS=45000

FWSMCP_MAX_SEARCH_RESULTS=25
FWSMCP_MAX_FETCH_CHARACTERS=100000
FWSMCP_MAX_SEARCH_BODY_BYTES=3145728
FWSMCP_MAX_PAGE_BODY_BYTES=8388608

FWSMCP_MAX_CONCURRENT_SEARCHES=2
FWSMCP_MAX_CONCURRENT_FETCHES=3
FWSMCP_MAX_OUTBOUND_REQUESTS=4

FWSMCP_CACHE_ENABLED=true
FWSMCP_SEARCH_CACHE_TTL_MS=900000
FWSMCP_NEWS_CACHE_TTL_MS=300000
FWSMCP_PAGE_CACHE_TTL_MS=1800000
FWSMCP_CACHE_MAX_ENTRIES=250

FWSMCP_GLOBAL_EXCLUDE_DOMAINS=
FWSMCP_SEARXNG_URL=
FWSMCP_DIAGNOSTICS_ENABLED=false
```

### 15.3 JSON configuration example

```json
{
  "defaults": {
    "region": "us-en",
    "language": "en",
    "safeSearch": "moderate"
  },
  "providers": {
    "order": ["duckduckgo", "bing", "wikipedia"],
    "strategy": "fallback",
    "duckduckgo": {
      "enabled": true,
      "minimumIntervalMs": 1500
    },
    "bing": {
      "enabled": true,
      "minimumIntervalMs": 1500
    },
    "wikipedia": {
      "enabled": true
    },
    "searxng": {
      "enabled": false,
      "baseUrl": ""
    }
  },
  "cache": {
    "enabled": true,
    "maxEntries": 250,
    "searchTtlMs": 900000,
    "newsTtlMs": 300000,
    "pageTtlMs": 1800000
  },
  "limits": {
    "maxSearchResults": 25,
    "maxFetchCharacters": 100000,
    "maxConcurrentSearches": 2,
    "maxConcurrentFetches": 3
  },
  "privacy": {
    "redactQueriesInLogs": true
  }
}
```

### 15.4 Configuration validation

- Parse through Zod.
- Reject unknown provider IDs.
- Clamp or reject unsafe numeric values.
- Return actionable startup messages to `stderr`.
- Exit nonzero on invalid config.
- Never silently accept malformed values.

---

## 16. Error Model

Define stable error codes:

```text
INVALID_INPUT
INVALID_URL
UNSUPPORTED_SCHEME
PRIVATE_NETWORK_BLOCKED
DNS_RESOLUTION_FAILED
FETCH_TIMEOUT
FETCH_TOO_LARGE
UNSUPPORTED_CONTENT_TYPE
PROVIDER_TIMEOUT
PROVIDER_RATE_LIMITED
PROVIDER_CHALLENGE
PROVIDER_PARSE_FAILED
PROVIDER_UNAVAILABLE
NO_RESULTS
ALL_PROVIDERS_FAILED
QUEUE_FULL
OPERATION_CANCELLED
INTERNAL_ERROR
```

Error object:

```ts
{
  code: string;
  message: string;
  retryable: boolean;
  provider?: string;
  details?: Record<string, unknown>;
}
```

Rules:

- Do not leak stack traces to MCP callers by default.
- Include stack traces in debug logs.
- Mark retryability accurately.
- Return provider attempts when all providers fail.
- Avoid overly verbose errors that consume agent context.

---

## 17. Logging and Observability

### 17.1 Logging principles

- `stdout`: MCP only.
- `stderr`: logs.
- Default level: `warn` or `info`.
- Query text redacted by default.
- URLs can be reduced to domain-only in normal logs.
- Debug mode may include full URLs but must be explicitly enabled.
- No telemetry.

### 17.2 Suggested log events

- `server_started`
- `tool_call_started`
- `tool_call_completed`
- `cache_hit`
- `cache_miss`
- `provider_attempt_started`
- `provider_attempt_completed`
- `provider_rate_limited`
- `provider_challenge_detected`
- `provider_parse_failed`
- `fetch_blocked_private_network`
- `fetch_too_large`
- `shutdown_started`
- `shutdown_completed`

### 17.3 Internal metrics

Process-local counters:

- Tool calls by tool.
- Provider success/failure.
- Cache hits/misses.
- Average provider latency.
- Active requests.
- Queue depth.
- Rate-limit events.
- Parse failures.
- Fetch rejection reasons.

Expose only through disabled-by-default diagnostics or debug logs.

---

## 18. Windows 11 Considerations

### 18.1 Installation modes

#### Development

```powershell
git clone <repository>
cd fast-web-search-mcp
npm ci
npm run build
```

#### Global local package

```powershell
npm install -g fast-web-search-mcp
```

#### Direct package execution

```powershell
npx -y fast-web-search-mcp
```

For fastest startup and deterministic behavior, prefer a local or global installation over `npx -y` on every launch.

### 18.2 Recommended OpenCode execution

Preferred:

```json
{
  "mcp": {
    "fast-web-search": {
      "type": "local",
      "command": [
        "fast-web-search-mcp"
      ],
      "enabled": true,
      "environment": {
        "FWSMCP_DEFAULT_REGION": "us-en",
        "FWSMCP_DEFAULT_LANGUAGE": "en",
        "FWSMCP_REDACT_QUERIES": "true"
      }
    }
  }
}
```

Windows may resolve npm global command shims through `.cmd`. If direct resolution fails, use:

```json
{
  "mcp": {
    "fast-web-search": {
      "type": "local",
      "command": [
        "cmd.exe",
        "/d",
        "/s",
        "/c",
        "fast-web-search-mcp"
      ],
      "enabled": true
    }
  }
}
```

For a repository checkout:

```json
{
  "mcp": {
    "fast-web-search": {
      "type": "local",
      "command": [
        "C:\\Program Files\\nodejs\\node.exe",
        "C:\\tools\\fast-web-search-mcp\\dist\\index.js"
      ],
      "cwd": "C:\\tools\\fast-web-search-mcp",
      "enabled": true
    }
  }
}
```

The explicit Node path is best for Windscribe process exclusion.

### 18.3 Windscribe split tunneling

Problem:

If Windscribe excludes `node.exe`, every Node application using that executable may bypass the VPN.

Recommended solutions, in order:

#### Option A: dedicated portable Node runtime

1. Install or extract a dedicated Node runtime only for this MCP:
   ```text
   C:\tools\fast-web-search-mcp\runtime\node.exe
   ```
2. Configure OpenCode to launch that exact executable.
3. Add that exact `node.exe` to Windscribe Exclusive split tunneling.
4. Other Node processes continue using the normal system Node executable.

This is the cleanest process-level separation.

#### Option B: dedicated packaged executable

Bundle the application into a standalone Windows executable using a maintained packaging approach compatible with the selected Node version.

Potential options must be evaluated at implementation time because Node single-executable tooling and third-party packagers change.

Target:

```text
C:\tools\fast-web-search-mcp\fast-web-search-mcp.exe
```

Exclude only this executable in Windscribe.

Tradeoffs:

- More complex release pipeline.
- Native/add-on packages complicate packaging.
- Dynamic imports and assets require careful bundling.
- This reinforces the recommendation to avoid native dependencies initially.

#### Option C: exclude normal Node executable

Simplest but broadest. Use only if the user is comfortable with all Node processes bypassing Windscribe.

### 18.4 Verification of VPN bypass

Create an optional command outside MCP protocol:

```powershell
fast-web-search-mcp doctor --network
```

It may:

- Resolve a public IP endpoint.
- Print the observed public IP to the terminal.
- Verify DNS and HTTPS connectivity.
- Avoid running automatically.
- Avoid exposing the IP through the MCP diagnostics tool.

Compare:

```powershell
C:\tools\fast-web-search-mcp\runtime\node.exe dist\index.js doctor --network
```

against a browser or normal system `curl` while Windscribe is connected.

### 18.5 Windows path and process rules

- Test paths containing spaces.
- Use `pathToFileURL` where needed.
- Avoid shell invocation in application code.
- Never build provider commands through string concatenation.
- Support Ctrl+C gracefully.
- Set UTF-8 behavior explicitly.
- Test PowerShell and `cmd.exe`.
- Test OpenCode launched from terminal and desktop contexts.

---

## 19. Packaging

### 19.1 Package metadata

Suggested `package.json`:

```json
{
  "name": "fast-web-search-mcp",
  "version": "0.1.0",
  "description": "A fast, lightweight, local MCP server for free web search and webpage extraction.",
  "type": "module",
  "bin": {
    "fast-web-search-mcp": "./dist/index.js"
  },
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "files": [
    "dist",
    "README.md",
    "LICENSE",
    "CHANGELOG.md"
  ],
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsup",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:integration": "vitest run test/integration",
    "test:security": "vitest run test/security",
    "benchmark": "node scripts/benchmark.mjs",
    "check:package": "publint && attw --pack",
    "prepublishOnly": "npm run typecheck && npm run lint && npm test && npm run build && npm run check:package"
  }
}
```

Add a shebang to the CLI entry:

```ts
#!/usr/bin/env node
```

Ensure the build preserves it.

### 19.2 Bundling

Use `tsup` initially:

- ESM output.
- Node platform.
- Target selected minimum Node version.
- Sourcemaps.
- Minification disabled for easier debugging initially.
- Tree shaking enabled.
- Preserve legal comments/licenses.
- Mark optional native dependencies external.
- Confirm dynamic imports work after bundling.

### 19.3 Lockfile and supply-chain hygiene

- Commit `package-lock.json`.
- Use `npm ci` in CI.
- Pin direct dependencies to controlled semver ranges.
- Enable Dependabot or Renovate.
- Review dependency updates.
- Run `npm audit`, but do not treat every low-confidence advisory as automatically blocking without review.
- Keep dependency count low.
- Publish provenance if released publicly.
- Enable npm 2FA for publishing.
- Avoid lifecycle scripts from unnecessary packages.

---

## 20. Testing Strategy

### 20.1 Unit tests

Cover:

- Input schema limits.
- Config parsing.
- Cache key normalization.
- URL canonicalization.
- Tracking parameter removal.
- Domain include/exclude matching.
- Private IP detection.
- IPv4 and IPv6 range handling.
- Deduplication.
- Ranking.
- Retry classification.
- Circuit breaker transitions.
- Rate limiter fairness.
- LRU expiration.
- Character truncation.
- Markdown cleanup.
- Error mapping.

### 20.2 Provider parser tests

Use saved sanitized fixtures.

For each provider:

- Standard result page.
- Empty result page.
- Changed/missing optional elements.
- CAPTCHA/challenge page.
- Consent page.
- Rate-limit page.
- Redirect-wrapped URLs.
- Non-English result.
- News result with and without date.

Do not run live provider requests in the normal unit test suite.

### 20.3 Integration tests

Use a local mock HTTP server to test:

- Redirect chains.
- Redirect to private IP rejection.
- Slow responses.
- Oversized responses.
- Streaming limits.
- Invalid content types.
- Gzip/br compression.
- Encoding behavior.
- Retry behavior.
- Partial `search_and_fetch`.
- Cancellation.
- Connection reuse where observable.

### 20.4 MCP contract tests

Verify:

- Server initializes through stdio.
- Tool list matches expected names.
- Input schemas are discoverable.
- Tool calls return valid MCP content.
- Errors are MCP-compatible.
- No log line appears on stdout.
- Server exits when stdin closes.
- Concurrent calls do not corrupt protocol output.

### 20.5 Security tests

Test rejection of:

- `http://localhost`
- `http://127.0.0.1`
- `http://[::1]`
- Private IPv4 ranges.
- Link-local addresses.
- Cloud metadata IPs.
- Decimal/octal/hex IP representations where URL parsing permits.
- Hostnames resolving to private addresses.
- Redirects to private addresses.
- Userinfo tricks.
- Mixed-case schemes.
- Unsupported schemes.
- Excessive redirects.
- Response decompression expansion.
- Malformed HTML.
- Extremely deep DOM.
- Huge attribute values.
- Prompt-injection-like page content remains data, not control flow.

### 20.6 Live smoke tests

Separate opt-in tests:

```powershell
npm run test:live
```

Rules:

- Disabled in CI by default.
- Low request count.
- Sequential execution.
- Respect configured delay.
- Validate only broad invariants, not exact ranking.
- Record provider failures without making releases impossible.
- Never hammer providers.

### 20.7 Performance tests

Measure:

- Cold process startup.
- Time to MCP initialization.
- RSS after startup.
- RSS after first search.
- Search orchestration overhead with mocked HTTP.
- Parsing time for small/medium/large fixtures.
- Extraction time.
- Cache hit latency.
- Concurrent request behavior.
- Event-loop delay.
- Memory after repeated calls.

Benchmark targets should be maintained in a checked-in baseline file but allow environment variance.

---

## 21. CI/CD

### 21.1 CI matrix

Run on:

- Windows latest.
- Ubuntu latest.
- Node 22.
- Current Node LTS/current supported version.

Required checks:

1. `npm ci`
2. Typecheck.
3. Lint.
4. Format check.
5. Unit tests.
6. Integration tests.
7. Security tests.
8. Build.
9. Package validation.
10. MCP stdio smoke test.
11. Windows executable/shim test.

### 21.2 Release strategy

Use semantic versioning:

- `0.x`: evolving tool and provider behavior.
- `1.0`: stable tool names and schemas.

Release artifacts:

- npm package.
- Source archive.
- Optional bundled Windows executable after packaging is proven.
- Checksums.
- Changelog.

Do not automatically publish from every main-branch commit.

### 21.3 Provider breakage handling

Provider parsers are inherently unstable.

Process:

1. Detect through user report or optional live smoke test.
2. Disable provider through config or release patch.
3. Add failing HTML fixture.
4. Update parser.
5. Add regression test.
6. Release patch.
7. Avoid blocking all searches when one provider breaks.

---

## 22. Implementation Phases

## Phase 0 — Research and spike

Deliverables:

- Confirm current official MCP SDK APIs.
- Confirm OpenCode local MCP configuration.
- Test Node startup and stdio lifecycle on Windows.
- Test Windscribe exclusion with dedicated Node runtime.
- Prototype one DuckDuckGo request and parse 5 results.
- Measure whether public endpoint access is stable enough.
- Confirm acceptable use and risk for personal automated queries.
- Decide exact minimum Node version.

Exit criteria:

- OpenCode successfully invokes a hello/search MCP tool.
- MCP exits when OpenCode closes.
- Search traffic bypasses Windscribe using the dedicated runtime.
- No Docker, WSL, or background service required.

## Phase 1 — MCP foundation

Implement:

- Repository scaffolding.
- TypeScript build.
- Official MCP SDK.
- Stdio transport.
- Logger to stderr.
- Config loader.
- Zod schemas.
- `web_search` stub.
- Graceful shutdown.
- CI baseline.

Exit criteria:

- MCP Inspector and OpenCode list the server and tool.
- No non-protocol stdout output.
- Startup benchmark recorded.

## Phase 2 — DuckDuckGo provider

Implement:

- Shared HTTP client.
- DuckDuckGo adapter.
- Parser fixtures.
- URL redirect-wrapper cleanup.
- Normalized results.
- Basic timeout.
- Challenge detection.
- Unit and integration tests.

Exit criteria:

- `web_search` returns stable normalized results.
- Parser survives fixture variations.
- Failures produce structured errors.

## Phase 3 — Orchestrator protections

Implement:

- Provider registry.
- Cache.
- In-flight coalescing.
- Concurrency limiter.
- Per-provider minimum interval.
- Retry classification.
- Circuit breaker.
- Domain filters.
- URL canonicalization.
- Deduplication.
- Ranking.

Exit criteria:

- Duplicate concurrent calls cause one upstream request.
- Cache hit is under target latency.
- Rate limits and timeouts are deterministic in tests.

## Phase 4 — Bing fallback and merge strategy

Implement:

- Bing adapter.
- Fallback provider selection.
- Provider attempt metadata.
- Optional two-provider merge strategy.
- Multi-provider deduplication.

Exit criteria:

- DuckDuckGo failure automatically falls back.
- Merge results remain stable and deduplicated.
- Provider failures do not crash the MCP.

## Phase 5 — `fetch_url`

Implement:

- URL validation.
- Public-IP resolution checks.
- Manual redirects.
- Streaming byte limits.
- Content-type handling.
- Readability extraction.
- Markdown and text output.
- Metadata extraction.
- SSRF/security tests.

Exit criteria:

- Public pages return clean content.
- Private/local targets are blocked.
- Oversized or binary responses are safely rejected.
- Redirect validation works.

## Phase 6 — `search_and_fetch`

Implement:

- Search candidate selection.
- Bounded concurrent fetch.
- Total character budget.
- Partial results.
- Failure list.
- Untrusted-content warning.

Exit criteria:

- One request yields search metadata and 1–3 cleaned pages.
- Individual fetch failures do not fail the operation.
- Hard operation timeout works.

## Phase 7 — News and optional providers

Implement:

- `news_search`.
- News parsing for providers that support it.
- Wikipedia provider.
- Optional configured SearXNG adapter.
- Provider capability negotiation.

Exit criteria:

- Missing date metadata is reported honestly.
- Unsupported filters yield warnings.
- SearXNG is disabled unless explicitly configured.

## Phase 8 — Packaging and Windows polish

Implement:

- npm `bin`.
- Global install instructions.
- OpenCode examples.
- Dedicated portable Node runtime instructions.
- Windscribe guide.
- `doctor` command.
- Troubleshooting.
- Package validation.

Exit criteria:

- Fresh Windows setup works from documented steps.
- OpenCode starts and stops the server correctly.
- Traffic-route verification is documented.

## Phase 9 — Optional standalone executable

Evaluate:

- Node single-executable support.
- Bundler compatibility.
- Dynamic imports/assets.
- Antivirus false positives.
- Startup and memory comparison.
- Windscribe exclusion.

Proceed only if:

- It materially simplifies VPN split tunneling.
- Build is reproducible.
- Runtime behavior remains reliable.
- Maintenance cost is acceptable.

---

## 23. Agent Implementation Instructions

The coding agent executing this plan should follow these rules:

1. Do not implement all phases in one unreviewed change.
2. Complete phases in order.
3. Keep the project runnable after every phase.
4. Add tests before or with implementation.
5. Never print logs to stdout.
6. Do not add a dependency without documenting why it is needed.
7. Prefer standard Node APIs.
8. Avoid native modules in the initial release.
9. Keep providers isolated behind the common interface.
10. Do not scrape multiple providers concurrently by default.
11. Do not implement CAPTCHA bypass.
12. Do not use browser automation.
13. Do not weaken SSRF checks merely to make a test URL work.
14. Return partial useful results where safe.
15. Record benchmarks before claiming an optimization.
16. Keep the result schemas stable and versioned.
17. Preserve exact publication dates only when provided by a trustworthy source field.
18. Never manufacture date, author, relevance, or confidence metadata.
19. Add fixtures for every provider parsing bug fixed.
20. Document deviations from this plan in an Architecture Decision Record.

---

## 24. Architecture Decision Records

Create `docs/adr/`.

Initial ADRs:

```text
0001-use-node-typescript.md
0002-use-stdio-as-default-transport.md
0003-native-provider-adapters-instead-of-ddgs-runtime.md
0004-memory-cache-before-persistent-cache.md
0005-no-browser-automation-in-v1.md
0006-public-web-only-fetch-policy.md
0007-fallback-provider-strategy-by-default.md
0008-dedicated-node-runtime-for-vpn-split-tunneling.md
```

Each ADR should contain:

- Context.
- Decision.
- Alternatives considered.
- Consequences.
- Review trigger.

---

## 25. Definition of Done for Version 1.0

Version 1.0 is done when:

### MCP

- OpenCode can launch it globally as a local MCP.
- It uses stdio correctly.
- It exits with the client.
- Tool schemas are documented.
- No protocol corruption occurs under concurrent calls.

### Search

- At least two general-web providers work.
- Fallback is implemented.
- Results use one normalized schema.
- Domain include/exclude filters work.
- Deduplication works.
- Timeouts, throttles, and caching work.
- Challenge/rate-limit failures are classified.

### Fetching

- Public HTTP(S) page fetching works.
- Local/private network targets are blocked.
- Redirects are validated.
- Size and time limits work.
- Main content is returned as Markdown or text.
- Binary content is handled safely.

### Research workflow

- `search_and_fetch` returns partial results safely.
- Total output budget is enforced.
- External content is marked untrusted.

### Windows

- Installation is documented and tested.
- OpenCode configuration is provided.
- Windscribe split-tunneling setup is documented.
- Dedicated runtime approach works.
- No service, Docker, WSL, or cloud host is needed.

### Quality

- Unit, integration, contract, and security tests pass.
- CI runs on Windows.
- Package passes validation.
- Benchmarks are recorded.
- Dependencies are documented.
- README and troubleshooting guide are complete.

---

## 26. Recommended Defaults Summary

```text
Project name:                 fast-web-search-mcp
Language:                     TypeScript
Runtime:                      Node.js 22+
Package manager:              npm
MCP SDK:                      @modelcontextprotocol/sdk
Default transport:            stdio
Persistent process:           No
HTTP listener:                No
Primary provider:             DuckDuckGo adapter
Secondary provider:           Bing adapter
Optional provider:            User-configured SearXNG
Default strategy:             Fallback
Default max results:          10
Hard max results:             25
Search timeout:               20 seconds
Provider timeout:             10 seconds
Page timeout:                 15 seconds
Search-and-fetch timeout:     45 seconds
Concurrent provider calls:    2
Concurrent page fetches:      3
Search cache TTL:             15 minutes
News cache TTL:               5 minutes
Page cache TTL:               30 minutes
Cache type:                   In-memory LRU
Browser automation:           No
Persistent database:          No
LLM summarization:            No
Private-network fetching:     Blocked
Logs:                         stderr
Query logging:                Redacted by default
VPN bypass:                   Dedicated Node executable excluded in Windscribe
```

---

## 27. Open Questions and Recommended Decisions

These questions do not block the first implementation because recommended defaults are supplied.

### 27.1 Should it be public on npm?

Recommended default: **keep the repository private initially**, install from a local path, and publish only after provider and security behavior stabilizes.

### 27.2 Should the project have only web search or also page fetching?

Recommended: include both. Search-only results are insufficient for many research agents.

### 27.3 Should image search be included?

Recommended: defer. It adds provider-specific complexity, large URLs, content-safety concerns, and limited value for coding/research agents.

### 27.4 Should it use a persistent cache?

Recommended: no for v1. Measure repeated request patterns first.

### 27.5 Should it support a single shared instance?

Recommended: no for v1. Stdio lifecycle and zero permanent resource use are more important. Reconsider only if multiple simultaneous OpenCode processes produce measurable overhead or rate-limit problems.

### 27.6 Should it emulate DDGS's broad provider coverage?

Recommended: no. Two reliable providers plus optional SearXNG are better than many brittle adapters.

### 27.7 Should it include a DDGS fallback?

Recommended: optional adapter only, not a core dependency.

### 27.8 Should it use a browser-like User-Agent?

Recommended: begin with an identifiable agent string. Add a configurable browser-compatible profile only where a provider otherwise returns unusable content, and document the reason.

### 27.9 Should it honor robots.txt for `fetch_url`?

Recommended: for one-off user-directed fetches, make robots checking configurable rather than mandatory in v1. For any future crawling or mapping tool, robots compliance should be mandatory.

### 27.10 Should the package expose Streamable HTTP later?

Recommended: keep the internal server construction transport-neutral, but do not expose HTTP in v1. Add it only when agents run on different machines.

---

## 28. Risks and Mitigations

### Risk: provider HTML changes

Mitigation:

- Isolated adapters.
- Saved fixtures.
- Parser regression tests.
- Fallback provider.
- Quick provider disable flag.

### Risk: providers block automated requests

Mitigation:

- Low concurrency.
- Minimum request intervals.
- Caching.
- No aggressive retries.
- Challenge detection.
- Fallback.
- Optional personal SearXNG.

### Risk: search quality is lower than paid APIs

Mitigation:

- Merge strategy when requested.
- Multiple providers.
- Domain filters.
- Fetch actual pages.
- Do not oversell relevance.

### Risk: MCP tool outputs consume too much context

Mitigation:

- Conservative defaults.
- Hard result limits.
- Character budgets.
- Metadata-only search tool.
- Separate `fetch_url`.
- Truncation indicators.

### Risk: SSRF through malicious pages or prompts

Mitigation:

- Public HTTP(S)-only policy.
- DNS/IP validation.
- Redirect validation.
- Size/time limits.
- No remote MCP exposure.
- Security test suite.
- Future DNS pinning with Undici connector.

### Risk: Node process exclusion bypasses VPN for unrelated apps

Mitigation:

- Dedicated portable Node executable or standalone packaged executable.

### Risk: npm dependency supply-chain compromise

Mitigation:

- Minimal dependency list.
- Lockfile.
- Review updates.
- CI checks.
- npm provenance for releases.
- Avoid unnecessary lifecycle scripts.

### Risk: multiple stdio instances create duplicate traffic

Mitigation:

- Per-process cache initially.
- Conservative request rate.
- Optional disk cache or local daemon only after measurement.
- Document that one OpenCode instance creates one MCP process.

---

## 29. Initial Backlog

### Epic A — MCP platform

- [ ] Initialize npm and TypeScript project.
- [ ] Add official MCP SDK.
- [ ] Implement stdio server.
- [ ] Add strict stdout/stderr separation.
- [ ] Add graceful shutdown.
- [ ] Add tool registration.
- [ ] Add MCP contract tests.

### Epic B — Configuration

- [ ] Define Zod config schema.
- [ ] Implement defaults.
- [ ] Implement environment parsing.
- [ ] Implement optional JSON config file.
- [ ] Add safe redacted config diagnostics.

### Epic C — HTTP

- [ ] Implement fetch wrapper.
- [ ] Add timeout composition.
- [ ] Add response streaming limits.
- [ ] Add retries.
- [ ] Add redirect handling.
- [ ] Add error mapping.
- [ ] Add connection reuse benchmark.

### Epic D — Search providers

- [ ] Define provider interface.
- [ ] Implement provider registry.
- [ ] Implement DuckDuckGo.
- [ ] Add DDG fixtures/tests.
- [ ] Implement Bing.
- [ ] Add Bing fixtures/tests.
- [ ] Implement Wikipedia.
- [ ] Add optional SearXNG.

### Epic E — Orchestration

- [ ] Validate and canonicalize queries.
- [ ] Implement provider selection.
- [ ] Implement fallback.
- [ ] Implement optional merge.
- [ ] Implement caching.
- [ ] Implement coalescing.
- [ ] Implement throttling.
- [ ] Implement circuit breaker.
- [ ] Implement normalization.
- [ ] Implement domain filters.
- [ ] Implement deduplication.
- [ ] Implement ranking.

### Epic F — Content extraction

- [ ] Validate public URLs.
- [ ] Block private ranges.
- [ ] Add redirect revalidation.
- [ ] Parse supported content types.
- [ ] Integrate Readability.
- [ ] Add Markdown conversion.
- [ ] Add metadata extraction.
- [ ] Add output budgets.
- [ ] Add untrusted-content warnings.

### Epic G — Agent tools

- [ ] Implement `web_search`.
- [ ] Implement `news_search`.
- [ ] Implement `fetch_url`.
- [ ] Implement `search_and_fetch`.
- [ ] Add optional `diagnostics`.

### Epic H — Windows and OpenCode

- [ ] Test global npm bin on Windows.
- [ ] Add OpenCode config.
- [ ] Test `.cmd` resolution.
- [ ] Add explicit Node path config.
- [ ] Test dedicated portable Node runtime.
- [ ] Document Windscribe split tunnel.
- [ ] Implement `doctor --network`.

### Epic I — Quality and release

- [ ] CI Windows/Linux.
- [ ] Coverage thresholds.
- [ ] Security test suite.
- [ ] Benchmarks.
- [ ] Package validation.
- [ ] README.
- [ ] Provider guide.
- [ ] Troubleshooting.
- [ ] Changelog.
- [ ] License.
- [ ] Release process.

---

## 30. Final Recommendation

Build **`fast-web-search-mcp`** as a focused TypeScript/Node MCP gateway rather than as a full reimplementation of every DDGS feature.

The best initial product is:

```text
OpenCode
  → local stdio MCP
  → native DuckDuckGo adapter
  → Bing fallback
  → normalized results
  → optional page fetch and extraction
```

Prioritize:

1. Correct MCP lifecycle.
2. Stable normalized schemas.
3. Provider isolation and fallback.
4. Rate limiting and caching.
5. Safe webpage fetching.
6. Windows and Windscribe behavior.
7. Tests and maintainability.

Do not optimize by adding many providers. Optimize by keeping the default path short, bounded, cached, and observable. The server can be lighter than a general-purpose metasearch framework because it supports only the capabilities your agents need, while still retaining a provider architecture that can grow later.
