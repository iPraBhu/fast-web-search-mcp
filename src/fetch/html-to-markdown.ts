/**
 * HTML to Markdown conversion using Turndown.
 */

// Lazy-loaded Turndown to avoid startup cost
let turndownInstance: { turndown(html: string): string } | null = null;

async function getTurndown() {
  if (!turndownInstance) {
    const TurndownService = (await import("turndown")).default;
    const service = new TurndownService({
      headingStyle: "atx",
      codeBlockStyle: "fenced",
      bulletListMarker: "-",
    });

    // Remove scripts and styles before conversion
    service.remove(["script", "style", "noscript"]);
    turndownInstance = service;
  }
  return turndownInstance;
}

/**
 * Convert HTML to Markdown.
 */
export async function htmlToMarkdown(html: string): Promise<string> {
  const service = await getTurndown();
  return service.turndown(html);
}
