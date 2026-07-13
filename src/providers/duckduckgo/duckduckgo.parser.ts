/**
 * DuckDuckGo HTML parser — extracts search results from HTML response.
 *
 * Uses cheerio for fast HTML parsing.
 * Supports both standard result pages and lite HTML endpoint.
 */

import * as cheerio from "cheerio";
import type { RawSearchResult } from "../provider.interface.js";

export interface ParseResult {
  results: RawSearchResult[];
  hasChallenge: boolean;
  isRateLimited: boolean;
  isEmpty: boolean;
  warnings: string[];
}

/**
 * Detect CAPTCHA or bot challenge pages.
 */
function detectChallenge($: cheerio.CheerioAPI): boolean {
  // Common challenge indicators
  const challengeSelectors = [
    "#challenge-form",
    ".challenge-form",
    '[id*="captcha"]',
    '[class*="captcha"]',
    "#botchallenge",
    ".bot-detect",
  ];

  for (const selector of challengeSelectors) {
    if ($(selector).length > 0) return true;
  }

  // Check page text for challenge messages
  const bodyText = $("body").text().toLowerCase();
  const challengePhrases = [
    "please confirm you are human",
    "bot detected",
    "access denied",
    "please verify",
    "unusual traffic",
    "automated queries",
  ];

  for (const phrase of challengePhrases) {
    if (bodyText.includes(phrase)) return true;
  }

  return false;
}

/**
 * Detect rate limiting pages.
 */
function detectRateLimited($: cheerio.CheerioAPI): boolean {
  const bodyText = $("body").text().toLowerCase();
  return bodyText.includes("too many requests") || bodyText.includes("rate limit");
}

/**
 * Parse DuckDuckGo HTML search results.
 */
export function parseDuckDuckGoHtml(html: string): ParseResult {
  const $ = cheerio.load(html);
  const warnings: string[] = [];

  // Check for challenges
  if (detectChallenge($)) {
    return {
      results: [],
      hasChallenge: true,
      isRateLimited: false,
      isEmpty: false,
      warnings: ["DuckDuckGo challenge/captcha detected"],
    };
  }

  if (detectRateLimited($)) {
    return {
      results: [],
      hasChallenge: false,
      isRateLimited: true,
      isEmpty: false,
      warnings: ["DuckDuckGo rate limit detected"],
    };
  }

  const results: RawSearchResult[] = [];

  // DuckDuckGo HTML results are in .result or .web-result elements
  // Try multiple selectors for resilience
  const resultSelectors = [".result", ".web-result", ".nrn-react-div"];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let $results: ReturnType<typeof $> = $([]);
  for (const selector of resultSelectors) {
    $results = $(selector);
    if ($results.length > 0) break;
  }

  $results.each((_index, element) => {
    const $el = $(element);

    // Extract title and URL
    const $link = $el.find("a[href]").first();
    const href = $link.attr("href");
    const title = $el.find("a.result__a, a.result-link, h2 a, .result__title a").first().text().trim();

    if (!title || !href) return;

    // DuckDuckGo wraps URLs through redirects — extract the actual URL
    let url = href;
    if (href.includes("//duckduckgo.com/l/")) {
      // DDG redirect wrapper — extract the actual URL from the 'uddg' parameter
      try {
        const ddgUrl = new URL(href, "https://duckduckgo.com");
        const actualUrl = ddgUrl.searchParams.get("uddg");
        if (actualUrl) {
          url = decodeURIComponent(actualUrl);
        }
      } catch {
        // Keep original URL if parsing fails
      }
    }

    // Extract snippet
    const snippet = $el
      .find(".result__snippet, .result__body, .snippet")
      .first()
      .text()
      .trim();

    // Extract display URL
    const displayUrl = $el.find(".result__url, .result__display-url").first().text().trim();

    results.push({
      title,
      url,
      snippet: snippet || undefined,
      displayUrl: displayUrl || undefined,
    });
  });

  // If no results found with primary selectors, try a more generic approach
  if (results.length === 0) {
    // Try to find links in the main content area
    const $main = $("body");
    $main.find("a[href]").each((_index, element) => {
      const $a = $(element);
      const href = $a.attr("href");
      const text = $a.text().trim();

      // Skip navigation, footer, and DuckDuckGo internal links
      if (!href || !text || text.length < 5) return;
      if (href.startsWith("/") || href.includes("duckduckgo.com")) return;
      if (href.includes("javascript:")) return;

      // Skip very short titles (likely UI elements)
      if (text.length < 10) return;

      // Check if this looks like a search result
      try {
        const urlObj = new URL(href);
        if (urlObj.protocol === "http:" || urlObj.protocol === "https:") {
          results.push({
            title: text,
            url: href,
          });
        }
      } catch {
        // Skip invalid URLs
      }
    });

    if (results.length === 0) {
      warnings.push("No results found — page structure may have changed");
    }
  }

  return {
    results: results.slice(0, 25), // Cap at 25
    hasChallenge: false,
    isRateLimited: false,
    isEmpty: results.length === 0,
    warnings,
  };
}
