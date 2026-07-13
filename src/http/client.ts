/**
 * Shared HTTP client wrapper.
 * Uses Node's built-in fetch with structured error handling.
 */

import { getHeaders } from "./headers.js";
import { HttpError, HttpTimeoutError, HttpBodyLimitError, HttpRedirectError } from "./errors.js";
import { getLogger } from "../observability/logger.js";
import { isPrivateHost } from "../utils/domains.js";

export interface HttpRequestOptions {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxBodyBytes?: number;
  redirect?: "follow" | "error" | "manual";
  maxRedirects?: number;
}

export interface HttpResponse {
  status: number;
  headers: Headers;
  body: string;
  finalUrl: string;
}

/**
 * Fetch a URL with timeout, size limit, and structured error handling.
 */
export async function httpFetch(options: HttpRequestOptions): Promise<HttpResponse> {
  const logger = getLogger();
  const {
    url,
    method = "GET",
    timeoutMs = 15_000,
    maxBodyBytes = 8_388_608, // 8 MB
    maxRedirects = 5,
  } = options;

  const headers = getHeaders(options.headers);

  logger.debug("HTTP request", { url: new URL(url).hostname, method });

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = url;
    let redirectCount = 0;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const response = await fetch(currentUrl, {
        method,
        headers,
        signal: controller.signal,
        redirect: "manual", // We handle redirects manually for validation
      });

      // Handle redirects
      if (response.status >= 300 && response.status < 400) {
        redirectCount++;
        if (redirectCount > maxRedirects) {
          throw new HttpRedirectError(
            `Too many redirects (${redirectCount})`,
            url,
            redirectCount,
          );
        }

        const location = response.headers.get("location");
        if (!location) {
          throw new HttpError("Redirect without Location header", response.status, url);
        }

        // Resolve relative redirects
        let redirectUrl: URL;
        try {
          redirectUrl = new URL(location, currentUrl);
        } catch {
          throw new HttpError("Invalid redirect URL", response.status, url);
        }

        // Validate redirect target is not a private/reserved address (SSRF protection)
        const redirectHost = redirectUrl.hostname.toLowerCase().replace(/^\[|\]$/g, "");
        if (redirectUrl.protocol !== "http:" && redirectUrl.protocol !== "https:") {
          throw new HttpError("Redirect to non-HTTP scheme blocked", response.status, url);
        }
        if (isPrivateHost(redirectHost)) {
          throw new HttpError("Redirect to private/reserved network blocked", response.status, url);
        }
        if (redirectUrl.username || redirectUrl.password) {
          throw new HttpError("Redirect with credentials blocked", response.status, url);
        }

        currentUrl = redirectUrl.toString();

        logger.debug("HTTP redirect", { from: new URL(url).hostname, to: new URL(currentUrl).hostname });
        continue;
      }

      // Check status
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        throw new HttpError(
          `HTTP ${response.status}: ${response.statusText}`,
          response.status,
          url,
          retryable,
        );
      }

      // Read body with size limit
      const contentLength = response.headers.get("content-length");
      if (contentLength && Number.parseInt(contentLength, 10) > maxBodyBytes) {
        throw new HttpBodyLimitError(
          `Response body exceeds ${maxBodyBytes} bytes`,
          url,
          maxBodyBytes,
        );
      }

      const reader = response.body?.getReader();
      if (!reader) {
        return {
          status: response.status,
          headers: response.headers,
          body: "",
          finalUrl: currentUrl,
        };
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        totalBytes += value.length;
        if (totalBytes > maxBodyBytes) {
          reader.cancel();
          throw new HttpBodyLimitError(
            `Response body exceeds ${maxBodyBytes} bytes`,
            url,
            maxBodyBytes,
          );
        }

        chunks.push(value);
      }

      const body = new TextDecoder().decode(Buffer.concat(chunks));

      return {
        status: response.status,
        headers: response.headers,
        body,
        finalUrl: currentUrl,
      };
    }

    // Unreachable but satisfies TypeScript
    throw new HttpError("Unexpected end of redirect chain", 0, url);
  } catch (err) {
    if (err instanceof HttpError || err instanceof HttpTimeoutError || err instanceof HttpBodyLimitError || err instanceof HttpRedirectError) {
      throw err;
    }

    if (err instanceof DOMException && err.name === "AbortError") {
      throw new HttpTimeoutError(`Request timed out after ${timeoutMs}ms`, url, timeoutMs);
    }

    throw new HttpError(
      `Network error: ${err instanceof Error ? err.message : String(err)}`,
      0,
      url,
      true,
    );
  } finally {
    clearTimeout(timeoutHandle);
  }
}
