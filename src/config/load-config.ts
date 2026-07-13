/**
 * Configuration loader — merges defaults, environment, and optional JSON file.
 */

import { parseEnvironment } from "./environment.js";
import { DEFAULTS } from "./defaults.js";
import { getLogger } from "../observability/logger.js";

export interface AppConfig {
  logLevel: string;
  logFormat: string;
  redactQueries: boolean;
  defaultRegion: string;
  defaultLanguage: string;
  safeSearch: string;
  providers: string[];
  providerStrategy: string;
  searchTimeoutMs: number;
  providerTimeoutMs: number;
  fetchTimeoutMs: number;
  researchTimeoutMs: number;
  maxSearchResults: number;
  maxFetchCharacters: number;
  maxSearchBodyBytes: number;
  maxPageBodyBytes: number;
  maxConcurrentSearches: number;
  maxConcurrentFetches: number;
  maxOutboundRequests: number;
  cacheEnabled: boolean;
  searchCacheTtlMs: number;
  newsCacheTtlMs: number;
  pageCacheTtlMs: number;
  cacheMaxEntries: number;
  globalExcludeDomains: string[];
  searxngUrl: string;
  diagnosticsEnabled: boolean;
}

export async function loadConfig(): Promise<AppConfig> {
  const envConfig = parseEnvironment();
  let fileConfig: Record<string, unknown> = {};

  // Try to load optional JSON config file
  const configPath = process.env.FWSMCP_CONFIG_FILE;
  if (configPath) {
    try {
      const { readFile } = await import("node:fs/promises");
      const raw = await readFile(configPath, "utf-8");
      fileConfig = JSON.parse(raw) as Record<string, unknown>;
    } catch (err) {
      const logger = getLogger();
      logger.warn("Failed to load config file, using environment defaults", {
        path: configPath,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const defaults = DEFAULTS as unknown as Record<string, unknown>;
  const envConfigRaw = envConfig as unknown as Record<string, unknown>;
  const merged = { ...defaults, ...fileConfig, ...envConfigRaw };
  const config = merged as unknown as AppConfig;

  // Log config (redacted)
  const logger = getLogger({ level: config.logLevel as "debug" | "info" | "warn" | "error" });
  logger.info("Configuration loaded", {
    providers: config.providers,
    strategy: config.providerStrategy,
    cacheEnabled: config.cacheEnabled,
    diagnosticsEnabled: config.diagnosticsEnabled,
  });

  return config;
}
