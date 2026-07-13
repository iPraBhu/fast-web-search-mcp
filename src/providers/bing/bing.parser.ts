/**
 * Bing HTML parser — extracts search results from Bing HTML responses.
 */

import * as cheerio from "cheerio";
import type { RawSearchResult } from "../provider.interface.js";

export interface BingParseResult {
  results: RawSearchResult[];
  hasChallenge: boolean;
  isRateLimited: boolean;
  isEmpty: boolean;
  warnings: string[];
}

function detectChallenge($: cheerio.CheerioAPI): boolean {
  const bodyText = $("body").text().toLowerCase();
  const challengePhrases = [
    "please complete the security check",
    "are you a human",
    "verify you are human",
    "unusual traffic",
    "bot detection",
  ];
  for (const phrase of challengePhrases) {
    if (bodyText.includes(phrase)) return true;
  }
  return false;
}

function detectRateLimited($: cheerio.CheerioAPI): boolean {
  const bodyText = $("body").text().toLowerCase();
  return bodyText.includes("too many requests") || bodyText.includes("rate limit");
}

/**
 * Parse Bing HTML search results.
 */
export function parseBingHtml(html: string): BingParseResult {
  const $ = cheerio.load(html);
  const warnings: string[] = [];

  if (detectChallenge($)) {
    return {
      results: [],
      hasChallenge: true,
      isRateLimited: false,
      isEmpty: false,
      warnings: ["Bing challenge/captcha detected"],
    };
  }

  if (detectRateLimited($)) {
    return {
      results: [],
      hasChallenge: false,
      isRateLimited: true,
      isEmpty: false,
      warnings: ["Bing rate limit detected"],
    };
  }

  const results: RawSearchResult[] = [];

  // Bing result selectors — try multiple for resilience
  const selectors = ["li.b_algo", ".b_algo", "li.b_algo h2 a"];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let $items: ReturnType<typeof $> = $([]);
  for (const selector of selectors) {
    if (selector.includes(" a")) {
      // For link selectors, find parent containers first
      $items = $(selector.replace(/ a$/, "")).filter("li.b_algo, .b_algo");
    } else {
      $items = $(selector);
    }
    if ($items.length > 0) break;
  }

  // If we didn't find items with specific selectors, try a broader approach
  if ($items.length === 0) {
    // Look for common Bing result structures
    $items = $(".b_algo");
  }

  $items.each((_index, element) => {
    const $el = $(element);

    // Extract title and URL from the main link
    const $link = $el.find("h2 a").first();
    const href = $link.attr("href");
    const title = $link.text().trim();

    if (!title || !href) return;

    // Validate URL
    let url = href;
    try {
      const urlObj = new URL(href);
      if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") {
        return;
      }
      url = urlObj.toString();
    } catch {
      return; // Skip invalid URLs
    }

    // Extract snippet
    const snippet = $el.find(".b_caption p, .b_lineclamp2, .b_algoSlug").first().text().trim();

    // Extract display URL
    const displayUrl = $el.find(".b_attribution cite, .tptt").first().text().trim();

    results.push({
      title,
      url,
      snippet: snippet || undefined,
      displayUrl: displayUrl || undefined,
    });
  });

  if (results.length === 0) {
    warnings.push("No results found — Bing page structure may have changed");
  }

  return {
    results: results.slice(0, 25),
    hasChallenge: false,
    isRateLimited: false,
    isEmpty: results.length === 0,
    warnings,
  };
}
