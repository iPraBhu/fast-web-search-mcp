import { describe, it, expect } from "vitest";
import { RateLimiter } from "../../../src/search/rate-limiter.js";

describe("RateLimiter", () => {
  it("allows immediate first request", async () => {
    const limiter = new RateLimiter(100);
    const start = Date.now();
    await limiter.acquire("provider1");
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(50); // Should be nearly instant
  });

  it("enforces minimum interval", async () => {
    const limiter = new RateLimiter(100);
    await limiter.acquire("provider1");

    const start = Date.now();
    await limiter.acquire("provider1");
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(90); // Allow some timing tolerance
  });

  it("resets cooldown on success", async () => {
    const limiter = new RateLimiter(100);
    await limiter.acquire("provider1");
    limiter.reportSuccess("provider1");

    const start = Date.now();
    await limiter.acquire("provider1");
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(50); // Should be nearly instant after reset
  });

  it("increases cooldown on rate limit", async () => {
    const limiter = new RateLimiter(100);
    await limiter.acquire("provider1");
    limiter.reportRateLimited("provider1");

    const state = limiter.getState("provider1");
    expect(state.cooldownMs).toBeGreaterThanOrEqual(100);
    expect(state.consecutiveFailures).toBe(1);
  });

  it("applies exponential backoff", async () => {
    const limiter = new RateLimiter(100);
    limiter.reportRateLimited("provider1");
    limiter.reportRateLimited("provider1");
    limiter.reportRateLimited("provider1");

    const state = limiter.getState("provider1");
    expect(state.cooldownMs).toBeGreaterThanOrEqual(400); // 100 * 2^2 = 400
    expect(state.consecutiveFailures).toBe(3);
  });

  it("respects retry-after hint", async () => {
    const limiter = new RateLimiter(100);
    limiter.reportRateLimited("provider1", 5000);

    const state = limiter.getState("provider1");
    expect(state.cooldownMs).toBe(5000);
  });

  it("checks availability", () => {
    const limiter = new RateLimiter(100);
    expect(limiter.isAvailable("provider1")).toBe(true);
  });

  it("resets all state", async () => {
    const limiter = new RateLimiter(100);
    await limiter.acquire("provider1");
    limiter.reportRateLimited("provider1");
    limiter.reset();

    const state = limiter.getState("provider1");
    expect(state.consecutiveFailures).toBe(0);
  });
});
