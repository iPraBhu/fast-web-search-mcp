import { describe, it, expect } from "vitest";
import { MemoryCache } from "../../../src/cache/memory-cache.js";

describe("MemoryCache", () => {
  it("stores and retrieves values", () => {
    const cache = new MemoryCache<string>();
    cache.set("key1", "value1", 60_000);
    const result = cache.get("key1");
    expect(result).toBeDefined();
    expect(result!.hit).toBe(true);
    expect(result!.value).toBe("value1");
  });

  it("returns undefined for missing keys", () => {
    const cache = new MemoryCache<string>();
    expect(cache.get("missing")).toBeUndefined();
  });

  it("respects TTL expiration", () => {
    const cache = new MemoryCache<string>();
    cache.set("key1", "value1", 1); // 1ms TTL
    // Wait for expiration
    const start = Date.now();
    while (Date.now() - start < 5) {
      // busy wait
    }
    expect(cache.get("key1")).toBeUndefined();
  });

  it("evicts oldest entries when full", () => {
    const cache = new MemoryCache<string>(3);
    cache.set("a", "1", 60_000);
    cache.set("b", "2", 60_000);
    cache.set("c", "3", 60_000);
    cache.set("d", "4", 60_000); // Should evict "a"

    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBeDefined();
    expect(cache.get("d")).toBeDefined();
  });

  it("moves accessed items to front (LRU)", () => {
    const cache = new MemoryCache<string>(3);
    cache.set("a", "1", 60_000);
    cache.set("b", "2", 60_000);
    cache.set("c", "3", 60_000);

    // Access "a" to move it to front
    cache.get("a");

    cache.set("d", "4", 60_000); // Should evict "b" (least recently used)

    expect(cache.get("a")).toBeDefined(); // Still exists
    expect(cache.get("b")).toBeUndefined(); // Evicted
  });

  it("updates existing keys", () => {
    const cache = new MemoryCache<string>();
    cache.set("key1", "value1", 60_000);
    cache.set("key1", "value2", 60_000);
    expect(cache.get("key1")!.value).toBe("value2");
  });

  it("deletes entries", () => {
    const cache = new MemoryCache<string>();
    cache.set("key1", "value1", 60_000);
    expect(cache.delete("key1")).toBe(true);
    expect(cache.get("key1")).toBeUndefined();
    expect(cache.delete("key1")).toBe(false);
  });

  it("checks has without modifying LRU", () => {
    const cache = new MemoryCache<string>(2);
    cache.set("a", "1", 60_000);
    cache.set("b", "2", 60_000);
    cache.has("a"); // Should not move "a" to front
    cache.set("c", "3", 60_000); // Should evict "a" since has() doesn't count
    expect(cache.get("a")).toBeUndefined();
  });

  it("clears all entries", () => {
    const cache = new MemoryCache<string>();
    cache.set("a", "1", 60_000);
    cache.set("b", "2", 60_000);
    cache.clear();
    expect(cache.size).toBe(0);
  });

  it("reports correct size", () => {
    const cache = new MemoryCache<string>();
    expect(cache.size).toBe(0);
    cache.set("a", "1", 60_000);
    expect(cache.size).toBe(1);
    cache.set("b", "2", 60_000);
    expect(cache.size).toBe(2);
  });
});
