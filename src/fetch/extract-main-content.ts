/**
 * HTML content extraction pipeline.
 *
 * Uses Mozilla Readability for main content extraction,
 * with fallbacks for <main>, <article>, and body text.
 */

import type { CheerioAPI } from "cheerio";
import * as cheerio from "cheerio";

export interface ExtractedContent {
  title?: string;
  byline?: string;
  siteName?: string;
  publishedAt?: string;
  content: string;
  textContent: string;
}

/**
 * Extract main content from HTML using Readability, with fallbacks.
 */
export async function extractMainContent(html: string, url: string): Promise<ExtractedContent> {
  const $ = cheerio.load(html);

  // Extract basic metadata first
  const meta = extractMetadata($, url);

  // Try Readability extraction
  try {
    const { parseHTML } = await import("linkedom");
    const { Readability } = await import("@mozilla/readability");
    const { document } = parseHTML(html);
    const reader = new Readability(document as never);
    const article = reader.parse();

    if (article && article.textContent && article.textContent.trim().length > 50) {
      return {
        title: article.title || meta.title,
        byline: article.byline || meta.byline,
        siteName: meta.siteName,
        publishedAt: meta.publishedAt,
        content: article.content || "",
        textContent: article.textContent || "",
      };
    }
  } catch {
    // Readability failed — fall through to fallbacks
  }

  // Fallback: try <main>
  const mainContent = extractBySelector($, "main");
  if (mainContent) {
    return {
      ...meta,
      content: mainContent,
      textContent: stripTags($, mainContent),
    };
  }

  // Fallback: try <article>
  const articleContent = extractBySelector($, "article");
  if (articleContent) {
    return {
      ...meta,
      content: articleContent,
      textContent: stripTags($, articleContent),
    };
  }

  // Fallback: body text
  const bodyContent = $("body").html() || "";
  return {
    ...meta,
    content: bodyContent,
    textContent: stripTags($, bodyContent),
  };
}

function extractMetadata($: CheerioAPI, url: string): Omit<ExtractedContent, "content" | "textContent"> {
  const title =
    $("meta[property='og:title']").attr("content") ||
    $("title").text().trim() ||
    undefined;

  const byline =
    $("meta[name='author']").attr("content") ||
    undefined;

  let siteName =
    $("meta[property='og:site_name']").attr("content") ||
    undefined;

  if (!siteName) {
    try {
      siteName = new URL(url).hostname;
    } catch {
      // ignore
    }
  }

  const publishedAt =
    $("meta[property='article:published_time']").attr("content") ||
    $("meta[name='date']").attr("content") ||
    $("meta[name='pubdate']").attr("content") ||
    undefined;

  return {
    title,
    byline,
    siteName,
    publishedAt,
  };
}

function extractBySelector($: CheerioAPI, selector: string): string | null {
  const $el = $(selector).first();
  if ($el.length === 0) return null;

  // Remove noise elements
  $el.find("script, style, nav, footer, aside, form, iframe").remove();
  const htmlStr = $el.html();
  return htmlStr && htmlStr.trim().length > 50 ? htmlStr : null;
}

/**
 * Strip HTML tags from a string, reusing an existing cheerio instance.
 */
function stripTags($: CheerioAPI, htmlStr: string): string {
  return $(htmlStr)
    .text()
    .replace(/\s+/g, " ")
    .trim();
}
