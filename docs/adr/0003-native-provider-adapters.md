# ADR-0003: Native provider adapters instead of DDGS runtime

## Status

Accepted

## Context

DDGS (DuckDuckGo Search) is Python-based. Requiring Python adds a second runtime, complicates Windows installation, and makes process routing for VPNs less obvious.

## Decision

Implement native TypeScript provider adapters for DuckDuckGo, Bing, Wikipedia, and optionally SearXNG.

## Alternatives Considered

- **DDGS Python subprocess**: Adds Python dependency, process spawning complexity
- **DDGS HTTP wrapper**: Would require maintaining a separate Python service
- **DDGS as optional adapter**: Documented as optional but not included in core

## Consequences

- No Python dependency
- Faster startup (no subprocess spawning)
- Cleaner Windscribe process exclusion
- Parser maintenance burden is ours but isolated per provider

## Review Trigger

If DDGS breadth of providers becomes essential and Python dependency is acceptable.
