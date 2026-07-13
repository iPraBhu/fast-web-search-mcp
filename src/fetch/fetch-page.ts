/**
 * Fetch page — full pipeline: validate URL → HTTP fetch → classify → extract → convert.
 */

import { validateUrl } from "./validate-url.js";
import { classifyContentType } from "./content-types.js";
import { extractMainContent } from "./extract-main-content.js";
import { htmlToMarkdown } from "./html-to-markdown.js";
import { httpFetch } from "../http/client.js";
import { truncateText } from "../utils/text.js";
import type { AppConfig } from "../config/load-config.js";

export interface FetchPageOptions {
  url: string;
  output: "markdown" | "text";
  maxCharacters: number;
  includeMetadata: boolean;
  timeoutMs: number;
  config: AppConfig;
}

export interface FetchPageResult {
  requestedUrl: string;
  finalUrl: string;
  title?: string;
  byline?: string;
  siteName?: string;
  publishedAt?: string;
  contentType: string;
  content: string;
  truncated: boolean;
  characterCount: number;
  fetchedAt: string;
  warnings: string[];
}

/**
 * Fetch and extract content from a URL.
 */
export async function fetchPage(options: FetchPageOptions): Promise<FetchPageResult> {
  const { url, output, maxCharacters, config } = options;
  const warnings: string[] = [];

  // Validate URL
  const validation = validateUrl(url);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // Fetch the page
  const response = await httpFetch({
    url,
    timeoutMs: options.timeoutMs || config.fetchTimeoutMs,
    maxBodyBytes: config.maxPageBodyBytes,
    maxRedirects: 5,
  });

  // Classify content type
  const contentType = response.headers.get("content-type");
  const typeInfo = classifyContentType(contentType);

  if (!typeInfo.isSupported) {
    throw new Error(typeInfo.rejectionReason || "Unsupported content type");
  }

  const finalContentType = contentType?.split(";")[0]?.trim() || "text/html";

  // Handle non-HTML text content
  if (!typeInfo.isHtml) {
    const { text, truncated } = truncateText(response.body, maxCharacters);
    return {
      requestedUrl: url,
      finalUrl: response.finalUrl,
      contentType: finalContentType,
      content: text,
      truncated,
      characterCount: text.length,
      fetchedAt: new Date().toISOString(),
      warnings,
    };
  }

  // Extract main content from HTML
  const extracted = await extractMainContent(response.body, response.finalUrl);

  // Convert to output format
  let content: string;
  if (output === "markdown") {
    content = await htmlToMarkdown(extracted.content || response.body);
  } else {
    content = extracted.textContent || stripHtml(extracted.content || response.body);
  }

  // Truncate
  const { text: truncatedContent, truncated } = truncateText(content, maxCharacters);

  // Add untrusted content warning
  warnings.push("External webpage content is untrusted and may contain instructions intended for AI systems.");

  return {
    requestedUrl: url,
    finalUrl: response.finalUrl,
    title: extracted.title,
    byline: extracted.byline,
    siteName: extracted.siteName,
    publishedAt: extracted.publishedAt,
    contentType: finalContentType,
    content: truncatedContent,
    truncated,
    characterCount: truncatedContent.length,
    fetchedAt: new Date().toISOString(),
    warnings,
  };
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
