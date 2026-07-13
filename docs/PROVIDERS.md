# Providers

## Built-in Providers

### DuckDuckGo (primary)

- **ID**: `duckduckgo`
- **Capabilities**: web search, time range, region, language, safe search
- **No API key required**
- **Endpoint**: `https://html.duckduckgo.com/html/`
- **Rate limit**: 1.5s minimum interval
- **Notes**: Uses the HTML endpoint for lightweight parsing. May encounter challenge pages.

### Bing (fallback)

- **ID**: `bing`
- **Capabilities**: web search, time range, safe search, site filter
- **No API key required**
- **Endpoint**: `https://www.bing.com/search`
- **Rate limit**: 1.5s minimum interval
- **Notes**: Good general coverage. Supports `site:` operator for domain filtering.

### Wikipedia (reference)

- **ID**: `wikipedia`
- **Capabilities**: language-aware entity lookup
- **No API key required**
- **Endpoint**: `https://{lang}.wikipedia.org/w/api.php`
- **Notes**: Useful for stable entity and concept lookup. Not a replacement for general web search.

### SearXNG (optional)

- **ID**: `searxng`
- **Capabilities**: web search, news, time range, language, safe search, site filter
- **Requires**: `FWSMCP_SEARXNG_URL` environment variable
- **Notes**: Activated only when configured. Never discovers public instances automatically.

## Provider Strategy

### Fallback (default)

Providers are tried in order until enough results are gathered:

```
DuckDuckGo → (if fails) → Bing → (if fails) → Wikipedia
```

### Merge

Top 2 providers are queried concurrently, results are merged, deduplicated, and reranked.

## Circuit Breaker

Each provider tracks consecutive failures:
- Opens after 3 consecutive qualifying failures
- Initial cooldown: 60 seconds
- Increases up to 10 minutes
- Allows one probe after cooldown
- State resets on success

## Adding a Custom Provider

Implement the `SearchProvider` interface:

```typescript
interface SearchProvider {
  readonly id: string;
  readonly displayName: string;
  readonly capabilities: ProviderCapabilities;
  isConfigured(): boolean;
  search(request: ProviderSearchRequest, context: ProviderContext): Promise<ProviderSearchResponse>;
}
```

Register it in the provider registry.
