/**
 * Per-provider rate limiter with dynamic cooldown on rate-limit responses.
 *
 * Uses a simple timer-based approach:
 * - Each provider has a minimum interval between requests.
 * - On 429/rate-limit, the cooldown increases.
 * - On success, the cooldown resets.
 */

export interface ProviderThrottleState {
  consecutiveFailures: number;
  lastFailureAt?: number;
  cooldownMs: number;
  nextAvailableAt: number;
}

export class RateLimiter {
  private states = new Map<string, ProviderThrottleState>();
  private defaultIntervalMs: number;

  constructor(defaultIntervalMs: number = 1500) {
    this.defaultIntervalMs = defaultIntervalMs;
  }

  /**
   * Wait until the provider is available, respecting rate limits.
   */
  async acquire(providerId: string, signal?: AbortSignal): Promise<void> {
    const state = this.getState(providerId);
    const now = Date.now();

    if (state.nextAvailableAt > now) {
      const waitMs = state.nextAvailableAt - now;

      // Check if signal is already aborted
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, waitMs);
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true },
        );
      });
    }

    // Set next available time
    const state2 = this.getState(providerId);
    state2.nextAvailableAt = Date.now() + this.defaultIntervalMs;
  }

  /**
   * Report a rate-limited response — increases cooldown.
   */
  reportRateLimited(providerId: string, retryAfterMs?: number): void {
    const state = this.getState(providerId);
    state.consecutiveFailures++;
    state.lastFailureAt = Date.now();

    // Exponential backoff: base * 2^(failures-1), capped at 10 minutes
    const base = retryAfterMs ?? this.defaultIntervalMs;
    const backoff = Math.min(base * Math.pow(2, state.consecutiveFailures - 1), 600_000);
    state.cooldownMs = backoff;
    state.nextAvailableAt = Date.now() + backoff;
  }

  /**
   * Report a success — resets failure state.
   */
  reportSuccess(providerId: string): void {
    const state = this.getState(providerId);
    state.consecutiveFailures = 0;
    state.cooldownMs = this.defaultIntervalMs;
    state.lastFailureAt = undefined;
    // Allow immediate next request after success
    state.nextAvailableAt = 0;
  }

  /**
   * Get the current state for a provider.
   */
  getState(providerId: string): ProviderThrottleState {
    let state = this.states.get(providerId);
    if (!state) {
      state = {
        consecutiveFailures: 0,
        cooldownMs: this.defaultIntervalMs,
        nextAvailableAt: 0,
      };
      this.states.set(providerId, state);
    }
    return state;
  }

  /**
   * Check if a provider is currently available.
   */
  isAvailable(providerId: string): boolean {
    const state = this.states.get(providerId);
    if (!state) return true;
    return Date.now() >= state.nextAvailableAt;
  }

  /**
   * Reset all state.
   */
  reset(): void {
    this.states.clear();
  }
}
