/**
 * Provider registry — manages available search providers.
 */

import type { SearchProvider } from "../providers/provider.interface.js";

export class ProviderRegistry {
  private providers = new Map<string, SearchProvider>();
  private order: string[] = [];

  /**
   * Register a provider.
   */
  register(provider: SearchProvider): void {
    this.providers.set(provider.id, provider);
    if (!this.order.includes(provider.id)) {
      this.order.push(provider.id);
    }
  }

  /**
   * Get a provider by ID.
   */
  get(id: string): SearchProvider | undefined {
    return this.providers.get(id);
  }

  /**
   * Get all registered providers in configured order.
   */
  getAll(): SearchProvider[] {
    return this.order
      .map((id) => this.providers.get(id))
      .filter((p): p is SearchProvider => p !== undefined);
  }

  /**
   * Get only configured (enabled) providers in configured order.
   */
  getEnabled(): SearchProvider[] {
    return this.getAll().filter((p) => p.isConfigured());
  }

  /**
   * Get providers that support a specific capability.
   */
  getByCapability(capability: "web" | "news"): SearchProvider[] {
    return this.getEnabled().filter((p) => p.capabilities[capability]);
  }

  /**
   * Get the ordered list of provider IDs.
   */
  getOrder(): string[] {
    return [...this.order];
  }

  /**
   * Check if a provider is registered.
   */
  has(id: string): boolean {
    return this.providers.has(id);
  }

  /**
   * Get the number of registered providers.
   */
  get size(): number {
    return this.providers.size;
  }
}
