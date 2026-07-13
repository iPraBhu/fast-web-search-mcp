/**
 * In-flight request coalescer — deduplicates identical concurrent requests.
 *
 * When multiple identical searches arrive simultaneously, only one
 * upstream request is made and all callers share the result.
 */

export interface CoalescerEntry<T> {
  promise: Promise<T>;
  refCount: number;
}

export class RequestCoalescer<T> {
  private inflight = new Map<string, CoalescerEntry<T>>();

  /**
   * Get or create a coalesced request.
   * If an identical request is already in-flight, returns its promise.
   * Otherwise, executes the factory and stores the promise.
   */
  async acquire(key: string, factory: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key);
    if (existing) {
      existing.refCount++;
      try {
        return await existing.promise;
      } finally {
        existing.refCount--;
        if (existing.refCount <= 0) {
          this.inflight.delete(key);
        }
      }
    }

    const entry: CoalescerEntry<T> = {
      promise: factory(),
      refCount: 1,
    };

    this.inflight.set(key, entry);

    try {
      const result = await entry.promise;
      return result;
    } finally {
      entry.refCount--;
      if (entry.refCount <= 0) {
        this.inflight.delete(key);
      }
    }
  }

  /**
   * Check if a request is currently in-flight.
   */
  has(key: string): boolean {
    return this.inflight.has(key);
  }

  /**
   * Get the number of in-flight requests.
   */
  get size(): number {
    return this.inflight.size;
  }

  /**
   * Clear all in-flight requests (does not cancel them).
   */
  clear(): void {
    this.inflight.clear();
  }
}
