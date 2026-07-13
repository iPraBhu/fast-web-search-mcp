/**
 * Search error types with structured error codes.
 */

export type ErrorCode =
  | "INVALID_INPUT"
  | "INVALID_URL"
  | "UNSUPPORTED_SCHEME"
  | "PRIVATE_NETWORK_BLOCKED"
  | "DNS_RESOLUTION_FAILED"
  | "FETCH_TIMEOUT"
  | "FETCH_TOO_LARGE"
  | "UNSUPPORTED_CONTENT_TYPE"
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_RATE_LIMITED"
  | "PROVIDER_CHALLENGE"
  | "PROVIDER_PARSE_FAILED"
  | "PROVIDER_UNAVAILABLE"
  | "NO_RESULTS"
  | "ALL_PROVIDERS_FAILED"
  | "QUEUE_FULL"
  | "OPERATION_CANCELLED"
  | "INTERNAL_ERROR";

export class SearchError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly retryable: boolean = false,
    public readonly provider?: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "SearchError";
  }

  toJSON(): Record<string, unknown> {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      provider: this.provider,
      details: this.details,
    };
  }
}
