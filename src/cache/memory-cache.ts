/**
 * In-memory LRU cache with TTL and max-entries eviction.
 * No native dependencies — pure TypeScript.
 */

import type { Cache, CacheGetResult, CacheEntry } from "./cache.interface.js";

interface LRUNode<T> {
  key: string;
  entry: CacheEntry<T>;
  prev: LRUNode<T> | null;
  next: LRUNode<T> | null;
}

export class MemoryCache<T> implements Cache<T> {
  private map = new Map<string, LRUNode<T>>();
  private head: LRUNode<T> | null = null;
  private tail: LRUNode<T> | null = null;
  private _maxEntries: number;

  constructor(maxEntries: number = 250) {
    this._maxEntries = maxEntries;
  }

  get size(): number {
    return this.map.size;
  }

  get(key: string): CacheGetResult<T> | undefined {
    const node = this.map.get(key);
    if (!node) return undefined;

    // Check TTL
    if (Date.now() > node.entry.expiresAt) {
      this.removeNode(node);
      this.map.delete(key);
      return undefined;
    }

    // Move to front (most recently used)
    this.moveToFront(node);

    return {
      hit: true,
      value: node.entry.value,
      age: Date.now() - node.entry.createdAt,
    };
  }

  set(key: string, value: T, ttlMs: number): void {
    const existingNode = this.map.get(key);
    if (existingNode) {
      // Update existing
      existingNode.entry = {
        value,
        expiresAt: Date.now() + ttlMs,
        createdAt: Date.now(),
      };
      this.moveToFront(existingNode);
      return;
    }

    // Create new node
    const node: LRUNode<T> = {
      key,
      entry: {
        value,
        expiresAt: Date.now() + ttlMs,
        createdAt: Date.now(),
      },
      prev: null,
      next: null,
    };

    this.map.set(key, node);
    this.addToFront(node);

    // Evict if over capacity
    while (this.map.size > this._maxEntries && this.tail) {
      const tailKey = this.tail.key;
      this.removeNode(this.tail);
      this.map.delete(tailKey);
    }
  }

  delete(key: string): boolean {
    const node = this.map.get(key);
    if (!node) return false;
    this.removeNode(node);
    this.map.delete(key);
    return true;
  }

  has(key: string): boolean {
    const node = this.map.get(key);
    if (!node) return false;
    if (Date.now() > node.entry.expiresAt) {
      this.removeNode(node);
      this.map.delete(key);
      return false;
    }
    return true;
  }

  clear(): void {
    this.map.clear();
    this.head = null;
    this.tail = null;
  }

  private addToFront(node: LRUNode<T>): void {
    node.prev = null;
    node.next = this.head;
    if (this.head) {
      this.head.prev = node;
    }
    this.head = node;
    if (!this.tail) {
      this.tail = node;
    }
  }

  private removeNode(node: LRUNode<T>): void {
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }
    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }
    node.prev = null;
    node.next = null;
  }

  private moveToFront(node: LRUNode<T>): void {
    if (node === this.head) return;
    this.removeNode(node);
    this.addToFront(node);
  }
}
