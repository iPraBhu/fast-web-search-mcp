/**
 * Text utility functions.
 */

/**
 * Truncate text to a maximum character count, adding indicator if truncated.
 */
export function truncateText(text: string, maxLength: number): { text: string; truncated: boolean } {
  if (text.length <= maxLength) {
    return { text, truncated: false };
  }
  const truncated = text.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  // Try to break at a word boundary
  const cutPoint = lastSpace > maxLength * 0.9 ? lastSpace : maxLength;
  return {
    text: truncated.slice(0, cutPoint) + "...",
    truncated: true,
  };
}

/**
 * Normalize whitespace: collapse runs, trim.
 */
export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Strip HTML tags from a string.
 */
export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
