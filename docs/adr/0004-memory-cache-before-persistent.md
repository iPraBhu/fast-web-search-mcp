# ADR-0004: Memory cache before persistent cache

## Status

Accepted

## Context

Repeated MCP restarts may waste identical queries. However, adding persistent storage (SQLite, files) introduces native dependencies, disk I/O, and cleanup complexity.

## Decision

Use bounded in-memory LRU cache for v1. No persistent storage.

## Alternatives Considered

- **SQLite persistent cache**: Best long-term choice but adds native dependency
- **JSON file cache**: Poor concurrency and expiry behavior
- **Redis**: External dependency, against the goal of zero infrastructure

## Consequences

- No native dependencies
- No disk writes
- No cleanup across versions
- No private history after process exit
- Fast access

## Review Trigger

If repeated MCP restarts create measurable waste or if cross-process caching is needed.
