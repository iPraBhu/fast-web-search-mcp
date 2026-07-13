# Configuration

fast-web-search-mcp is configured via environment variables.

## Environment Variables

### Logging

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_LOG_LEVEL` | `warn` | Log level: `debug`, `info`, `warn`, `error` |
| `FWSMCP_LOG_FORMAT` | `text` | Log format: `text` or `json` |
| `FWSMCP_REDACT_QUERIES` | `true` | Redact query text in logs |

### Defaults

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_DEFAULT_REGION` | `us-en` | Default region code for searches |
| `FWSMCP_DEFAULT_LANGUAGE` | `en` | Default language code |
| `FWSMCP_SAFE_SEARCH` | `moderate` | Safe search level: `off`, `moderate`, `strict` |

### Providers

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_PROVIDERS` | `duckduckgo,bing,wikipedia` | Comma-separated provider list |
| `FWSMCP_PROVIDER_STRATEGY` | `fallback` | Strategy: `fallback` (try in order) or `merge` (query top 2) |
| `FWSMCP_SEARXNG_URL` | (empty) | SearXNG instance URL (optional) |

### Timeouts

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_SEARCH_TIMEOUT_MS` | `20000` | Search operation timeout |
| `FWSMCP_PROVIDER_TIMEOUT_MS` | `10000` | Per-provider request timeout |
| `FWSMCP_FETCH_TIMEOUT_MS` | `15000` | Page fetch timeout |
| `FWSMCP_RESEARCH_TIMEOUT_MS` | `45000` | search_and_fetch timeout |

### Limits

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_MAX_SEARCH_RESULTS` | `25` | Maximum search results |
| `FWSMCP_MAX_FETCH_CHARACTERS` | `100000` | Maximum fetched content length |
| `FWSMCP_MAX_CONCURRENT_SEARCHES` | `2` | Concurrent search provider calls |
| `FWSMCP_MAX_CONCURRENT_FETCHES` | `3` | Concurrent page fetches |

### Cache

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_CACHE_ENABLED` | `true` | Enable in-memory cache |
| `FWSMCP_SEARCH_CACHE_TTL_MS` | `900000` | Search cache TTL (15 min) |
| `FWSMCP_NEWS_CACHE_TTL_MS` | `300000` | News cache TTL (5 min) |
| `FWSMCP_PAGE_CACHE_TTL_MS` | `1800000` | Page cache TTL (30 min) |
| `FWSMCP_CACHE_MAX_ENTRIES` | `250` | Maximum cache entries |

### Privacy

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_GLOBAL_EXCLUDE_DOMAINS` | (empty) | Comma-separated domains to always exclude |

### Diagnostics

| Variable | Default | Description |
|----------|---------|-------------|
| `FWSMCP_DIAGNOSTICS_ENABLED` | `false` | Enable the diagnostics MCP tool |

## JSON Configuration

Set `FWSMCP_CONFIG_FILE` to a JSON file path for file-based configuration:

```json
{
  "defaults": {
    "region": "us-en",
    "language": "en",
    "safeSearch": "moderate"
  },
  "providers": {
    "order": ["duckduckgo", "bing", "wikipedia"],
    "strategy": "fallback"
  },
  "cache": {
    "enabled": true,
    "maxEntries": 250
  }
}
```

Environment variables take precedence over JSON config values.
