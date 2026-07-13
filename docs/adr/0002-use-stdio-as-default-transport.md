# ADR-0002: Use stdio as default transport

## Status

Accepted

## Context

The MCP server is launched by OpenCode and needs to communicate via a simple, local-only transport.

## Decision

Use MCP `StdioServerTransport` as the default and only transport for v1.

## Alternatives Considered

- **Streamable HTTP**: Would require a persistent listener and port management
- **WebSocket**: More complex, not needed for local use

## Consequences

- No network listener or open port
- Process lifecycle tied to the MCP client
- Clean startup and shutdown
- Simple Windscribe split tunneling

## Review Trigger

If agents need to run on different machines or if persistent mode is needed.
