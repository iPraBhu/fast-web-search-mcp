# OpenCode Integration

## Global Install

```bash
npm install -g fast-web-search-mcp
```

## OpenCode Configuration

### Simple (global install)

```json
{
  "mcp": {
    "fast-web-search": {
      "type": "local",
      "command": ["fast-web-search-mcp"],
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

### Windows with .cmd shim

If direct resolution fails:

```json
{
  "mcp": {
    "fast-web-search": {
      "type": "local",
      "command": ["cmd.exe", "/d", "/s", "/c", "fast-web-search-mcp"],
      "enabled": true
    }
  }
}
```

### Repository checkout (explicit Node path)

Best for Windscribe split tunneling:

```json
{
  "mcp": {
    "fast-web-search": {
      "type": "local",
      "command": ["C:\\Program Files\\nodejs\\node.exe", "C:\\tools\\fast-web-search-mcp\\dist\\index.js"],
      "cwd": "C:\\tools\\fast-web-search-mcp",
      "enabled": true
    }
  }
}
```

### With SearXNG

If you have a personal SearXNG instance:

```json
{
  "mcp": {
    "fast-web-search": {
      "type": "local",
      "command": ["fast-web-search-mcp"],
      "enabled": true,
      "environment": {
        "FWSMCP_SEARXNG_URL": "http://localhost:8888",
        "FWSMCP_PROVIDERS": "duckduckgo,bing,searxng"
      }
    }
  }
}
```

## Windscribe Split Tunneling

### Option A: Dedicated Node Runtime (Recommended)

1. Install a dedicated Node.js in `C:\tools\fast-web-search-mcp\runtime\`
2. Configure OpenCode to use that exact `node.exe`
3. Add that `node.exe` to Windscribe Exclusive split tunneling

### Option B: Exclude the MCP executable

If using a bundled executable, exclude only that file.

## Verifying

Check that the server starts and tools are listed:

```bash
npx @anthropic-ai/mcp-inspector fast-web-search-mcp
```
