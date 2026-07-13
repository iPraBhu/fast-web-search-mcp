# ADR-0001: Use Node.js and TypeScript

## Status

Accepted

## Context

The MCP server needs to run on Windows 11 with minimal dependencies, fast startup, and good TypeScript support for the official MCP SDK.

## Decision

Use Node.js 22+ with TypeScript, ESM modules, and npm as the package manager.

## Alternatives Considered

- **Deno**: Smaller ecosystem, MCP SDK less mature
- **Bun**: Newer, less stable on Windows
- **Go**: No native MCP SDK, would require custom protocol implementation
- **Python**: DDGS is Python-based but adds runtime complexity

## Consequences

- Node includes built-in `fetch` (Undici)
- Official MCP TypeScript SDK available
- npm packaging straightforward
- TypeScript provides type safety and better developer experience

## Review Trigger

If Node.js startup overhead becomes unacceptable or if MCP SDK drops TypeScript support.
