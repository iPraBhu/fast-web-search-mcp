/**
 * Date utility functions.
 */

/**
 * Parse a date string safely, returning undefined if invalid.
 */
export function safeParseDate(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined;
  try {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return undefined;
    return date.toISOString();
  } catch {
    return undefined;
  }
}

/**
 * Get a time range filter as ISO date bounds.
 */
export function getTimeRangeBounds(
  timeRange: "day" | "week" | "month" | "year" | "any",
): { from?: string; to?: string } {
  if (timeRange === "any") return {};

  const now = new Date();
  const from = new Date(now);

  switch (timeRange) {
    case "day":
      from.setDate(from.getDate() - 1);
      break;
    case "week":
      from.setDate(from.getDate() - 7);
      break;
    case "month":
      from.setMonth(from.getMonth() - 1);
      break;
    case "year":
      from.setFullYear(from.getFullYear() - 1);
      break;
  }

  return {
    from: from.toISOString(),
    to: now.toISOString(),
  };
}
