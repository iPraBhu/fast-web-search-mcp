# Troubleshooting

## Server won't start

**Check Node.js version:**
```bash
node --version  # Must be 22+
```

**Check MCP configuration:**
- Ensure the command path is correct
- On Windows, try wrapping with `cmd.exe /d /s /c`
- Check that `fast-web-search-mcp` is in PATH (global install)

## No search results

**Check network connectivity:**
```bash
curl https://html.duckduckgo.com/html/?q=test
```

**Check provider status:**
- DuckDuckGo may show challenge pages if called too frequently
- Bing may rate-limit aggressive usage
- Enable debug logging: `FWSMCP_LOG_LEVEL=debug`

**Check configuration:**
- Ensure `FWSMCP_PROVIDERS` includes at least one provider
- Check `FWSMCP_SAFE_SEARCH` is not set to `strict` if blocking results

## Fetch URL fails

**SSRF blocks:**
- URLs with `localhost`, private IPs, or `file://` are blocked by design
- Use only public HTTP/HTTPS URLs

**Content type rejected:**
- PDF, images, audio, video are not supported in v1
- Only HTML, plain text, and JSON are extracted

**Timeout:**
- Increase `FWSMCP_FETCH_TIMEOUT_MS` for slow sites
- Default is 15 seconds

## High memory usage

- In-memory cache holds up to 250 entries
- Reduce `FWSMCP_CACHE_MAX_ENTRIES` if needed
- Cache is cleared on process restart

## OpenCode doesn't detect tools

**Check MCP connection:**
```bash
# Test MCP protocol directly
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"capabilities":{},"clientInfo":{"name":"test"},"protocolVersion":"2024-11-05"}}' | fast-web-search-mcp
```

**Common issues:**
- Node.js path incorrect on Windows
- `.cmd` shim not resolved — use explicit `cmd.exe` wrapper
- Process exits immediately — check stderr for errors

## Debugging

Enable debug logging:
```bash
FWSMCP_LOG_LEVEL=debug fast-web-search-mcp
```

All logs go to stderr. MCP protocol messages go to stdout.
