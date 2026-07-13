import { describe, it, expect } from "vitest";
import { RequestCoalescer } from "../../../src/search/coalescer.js";

describe("RequestCoalescer", () => {
  it("executes factory for new requests", async () => {
    const coalescer = new RequestCoalescer<string>();
    let callCount = 0;

    const result = await coalescer.acquire("key1", async () => {
      callCount++;
      return "result1";
    });

    expect(result).toBe("result1");
    expect(callCount).toBe(1);
  });

  it("coalesces identical concurrent requests", async () => {
    const coalescer = new RequestCoalescer<string>();
    let callCount = 0;

    // Start multiple identical requests simultaneously
    const promises = [
      coalescer.acquire("key1", async () => {
        callCount++;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return "result1";
      }),
      coalescer.acquire("key1", async () => {
        callCount++;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return "result2";
      }),
      coalescer.acquire("key1", async () => {
        callCount++;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return "result3";
      }),
    ];

    const results = await Promise.all(promises);

    expect(callCount).toBe(1); // Only one factory call
    expect(results).toEqual(["result1", "result1", "result1"]);
  });

  it("allows new requests after previous completes", async () => {
    const coalescer = new RequestCoalescer<string>();
    let callCount = 0;

    await coalescer.acquire("key1", async () => {
      callCount++;
      return "first";
    });

    await coalescer.acquire("key1", async () => {
      callCount++;
      return "second";
    });

    expect(callCount).toBe(2);
  });

  it("reports has correctly", async () => {
    const coalescer = new RequestCoalescer<string>();

    expect(coalescer.has("key1")).toBe(false);

    const promise = coalescer.acquire("key1", async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return "result";
    });

    // Should be in-flight during execution
    // Note: this is timing-dependent, but with 50ms delay it should be
    expect(coalescer.has("key1")).toBe(true);

    await promise;
    expect(coalescer.has("key1")).toBe(false);
  });

  it("clears in-flight requests", async () => {
    const coalescer = new RequestCoalescer<string>();
    coalescer.acquire("key1", async () => "result");
    coalescer.clear();
    expect(coalescer.size).toBe(0);
  });
});
