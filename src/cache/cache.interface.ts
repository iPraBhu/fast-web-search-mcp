/**
 * Cache interface — contract for all cache implementations.
 */

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  createdAt: number;
}

export interface CacheGetResult<T> {
  hit: boolean;
  value?: T;
  age: number;
}

export interface Cache<T> {
  get(key: string): CacheGetResult<T> | undefined;
  set(key: string, value: T, ttlMs: number): void;
  delete(key: string): boolean;
  has(key: string): boolean;
  clear(): void;
  readonly size: number;
}
