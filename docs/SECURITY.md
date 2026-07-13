# Security

## Threat Model

fast-web-search-mcp is a local MCP server that:
- Communicates only via stdio (no network listener)
- Fetches only public HTTP/HTTPS URLs
- Runs only while an MCP client (like OpenCode) is active
- Exits when the client disconnects

## Protections

### SSRF Prevention

`fetch_url` blocks access to:
- `localhost` and `.localhost`
- IPv4 loopback (`127.0.0.0/8`)
- IPv6 loopback (`::1`)
- Private RFC1918 ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`)
- Link-local (`169.254.0.0/16`)
- Carrier-grade NAT (`100.64.0.0/10`)
- Cloud metadata IPs (`169.254.169.254`)
- Documentation ranges (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`)
- URLs with credentials (username/password)
- Non-HTTP schemes (`file:`, `ftp:`, `javascript:`, `data:`, etc.)

### Content Safety

- No JavaScript execution from fetched pages
- Readability extracts clean article content
- Scripts, styles, iframes, and forms are stripped
- Binary content types are rejected
- Output includes untrusted content warnings

### Resource Limits

- Response body size limits (3 MB search, 8 MB fetch)
- Character truncation (configurable, default 20K per page)
- Request timeouts (configurable)
- Maximum redirects (5)
- Cache size limits

### Privacy

- Query text is redacted in logs by default
- No telemetry or analytics
- Cache is in-memory only (lost on process exit)
- No persistent storage
- No network listener

### Supply Chain

- Minimal dependencies
- Lockfile committed
- No native modules
- No lifecycle scripts from untrusted packages

## Limitations

- DNS rebinding: Pre-resolution IP validation is performed, but strict DNS pinning requires Undici connector (not yet implemented)
- Rate limiting is best-effort; aggressive scraping may trigger provider blocks
- `fetch_url` follows redirects but validates each destination

## Reporting Vulnerabilities

Report security issues responsibly. Do not open public issues for security vulnerabilities.
