/**
 * Async utility functions.
 */

/**
 * Execute a function with a timeout.
 * Returns undefined if the operation times out.
 */
export async function withTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  onTimeout?: () => void,
): Promise<T | undefined> {
  let timeoutHandle: ReturnType<typeof setTimeout>;

  const timeoutPromise = new Promise<undefined>((resolve) => {
    timeoutHandle = setTimeout(() => {
      onTimeout?.();
      resolve(undefined);
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([fn(), timeoutPromise]);
    clearTimeout(timeoutHandle!);
    return result as T;
  } catch (error) {
    clearTimeout(timeoutHandle!);
    throw error;
  }
}

/**
 * Execute multiple async operations with bounded concurrency.
 */
export async function pAll<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number,
): Promise<Array<{ status: "fulfilled"; value: T } | { status: "rejected"; reason: unknown }>> {
  const results: Array<{ status: "fulfilled"; value: T } | { status: "rejected"; reason: unknown }> = [];
  const executing = new Set<Promise<void>>();

  for (const task of tasks) {
    const promise = task()
      .then((value) => {
        results.push({ status: "fulfilled", value });
      })
      .catch((reason) => {
        results.push({ status: "rejected", reason });
      })
      .finally(() => {
        executing.delete(promise);
      });

    executing.add(promise);

    if (executing.size >= concurrency) {
      await Promise.race(executing);
    }
  }

  await Promise.all(executing);
  return results;
}

/**
 * Create a promise that resolves after a delay.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
