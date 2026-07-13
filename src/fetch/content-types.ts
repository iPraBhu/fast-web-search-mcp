/**
 * Content type detection and handling.
 */

const SUPPORTED_TEXT_TYPES = new Set([
  "text/html",
  "text/plain",
  "text/css",
  "text/xml",
  "application/json",
  "application/xml",
  "application/xhtml+xml",
]);

const REJECTED_TYPES = new Set([
  "application/pdf",
  "image/",
  "audio/",
  "video/",
  "application/zip",
  "application/x-tar",
  "application/gzip",
  "application/octet-stream",
  "application/x-executable",
  "application/x-msdownload",
]);

export interface ContentTypeInfo {
  isSupported: boolean;
  isText: boolean;
  isHtml: boolean;
  rejectionReason?: string;
}

/**
 * Determine if a content type is supported for extraction.
 */
export function classifyContentType(contentType: string | null): ContentTypeInfo {
  if (!contentType) {
    return { isSupported: true, isText: true, isHtml: false };
  }

  const normalized = contentType.split(";")[0]!.trim().toLowerCase();

  // Check rejected types first
  for (const rejected of REJECTED_TYPES) {
    if (normalized.startsWith(rejected)) {
      return {
        isSupported: false,
        isText: false,
        isHtml: false,
        rejectionReason: `Unsupported content type: ${normalized}`,
      };
    }
  }

  const isHtml = normalized.includes("html");
  const isText = normalized.startsWith("text/") || SUPPORTED_TEXT_TYPES.has(normalized);

  return {
    isSupported: true,
    isText,
    isHtml,
  };
}
