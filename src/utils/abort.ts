/**
 * Abort signal utilities for composing timeouts and cancellation.
 */

export function composeAbortSignals(...signals: (AbortSignal | undefined)[]): AbortSignal {
  const controller = new AbortController();

  for (const signal of signals) {
    if (!signal) continue;
    if (signal.aborted) {
      controller.abort(signal.reason);
      return controller.signal;
    }
    signal.addEventListener(
      "abort",
      () => {
        controller.abort(signal.reason);
      },
      { once: true },
    );
  }

  return controller.signal;
}

export function withTimeout(_signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  return AbortSignal.timeout(timeoutMs);
}
