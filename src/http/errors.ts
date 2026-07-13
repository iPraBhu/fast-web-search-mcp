/**
 * HTTP error types for structured error handling.
 */

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly url: string,
    public readonly retryable: boolean = false,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export class HttpTimeoutError extends Error {
  constructor(
    message: string,
    public readonly url: string,
    public readonly timeoutMs: number,
  ) {
    super(message);
    this.name = "HttpTimeoutError";
  }
}

export class HttpBodyLimitError extends Error {
  constructor(
    message: string,
    public readonly url: string,
    public readonly limitBytes: number,
  ) {
    super(message);
    this.name = "HttpBodyLimitError";
  }
}

export class HttpRedirectError extends Error {
  constructor(
    message: string,
    public readonly url: string,
    public readonly redirectCount: number,
  ) {
    super(message);
    this.name = "HttpRedirectError";
  }
}
