/**
 * No-op cache — always miss, never store.
 * Used when caching is disabled.
 */

import type { Cache, CacheGetResult } from "./cache.interface.js";

export class NoOpCache implements Cache<unknown> {
  get(_key: string): CacheGetResult<unknown> | undefined {
    return undefined;
  }

  set(_key: string, _value: unknown, _ttlMs: number): void {
    // No-op
  }

  delete(_key: string): boolean {
    return false;
  }

  has(_key: string): boolean {
    return false;
  }

  clear(): void {
    // No-op
  }

  get size(): number {
    return 0;
  }
}
