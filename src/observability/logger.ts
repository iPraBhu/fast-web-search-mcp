/**
 * Structured logger that writes to stderr.
 * Never writes to stdout — that's reserved for MCP protocol.
 */

type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  [key: string]: unknown;
}

export class Logger {
  private minLevel: number;
  private format: "text" | "json";
  private redact: boolean;

  constructor(options: { level?: LogLevel; format?: "text" | "json"; redact?: boolean } = {}) {
    this.minLevel = LOG_LEVEL_ORDER[options.level ?? "warn"];
    this.format = options.format ?? "text";
    this.redact = options.redact ?? true;
  }

  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVEL_ORDER[level] >= this.minLevel;
  }

  private redactValue(value: unknown): unknown {
    if (!this.redact) return value;
    if (typeof value === "string" && value.length > 0) {
      // Redact query-like strings but keep domain-level info
      if (value.length > 30 && !value.includes("://")) {
        return "[REDACTED]";
      }
    }
    return value;
  }

  private formatText(entry: LogEntry): string {
    const parts = [`${entry.timestamp} [${entry.level.toUpperCase()}]`, entry.message];
    for (const [key, value] of Object.entries(entry)) {
      if (key === "level" || key === "message" || key === "timestamp") continue;
      parts.push(`${key}=${JSON.stringify(this.redactValue(value))}`);
    }
    return parts.join(" ");
  }

  private formatJson(entry: LogEntry): string {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(entry)) {
      cleaned[key] = key === "message" || key === "timestamp" || key === "level" ? value : this.redactValue(value);
    }
    return JSON.stringify(cleaned);
  }

  private log(level: LogLevel, message: string, data?: Record<string, unknown>): void {
    if (!this.shouldLog(level)) return;

    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...data,
    };

    const formatted = this.format === "json" ? this.formatJson(entry) : this.formatText(entry);
    process.stderr.write(formatted + "\n");
  }

  debug(message: string, data?: Record<string, unknown>): void {
    this.log("debug", message, data);
  }

  info(message: string, data?: Record<string, unknown>): void {
    this.log("info", message, data);
  }

  warn(message: string, data?: Record<string, unknown>): void {
    this.log("warn", message, data);
  }

  error(message: string, data?: Record<string, unknown>): void {
    this.log("error", message, data);
  }
}

// Singleton logger instance
let loggerInstance: Logger | null = null;

export function getLogger(options?: { level?: LogLevel; format?: "text" | "json"; redact?: boolean }): Logger {
  if (!loggerInstance) {
    loggerInstance = new Logger(options);
  }
  return loggerInstance;
}

export function resetLogger(): void {
  loggerInstance = null;
}
