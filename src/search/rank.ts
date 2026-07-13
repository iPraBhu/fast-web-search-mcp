/**
 * Search result ranking — conservative, explainable scoring.
 *
 * Score components:
 * - Upstream rank position (inverse)
 * - Provider reliability weight
 * - Domain match bonus (for include_filters)
 * - Freshness bonus (verified publication date)
 * - Metadata quality bonus
 * - URL quality penalty (tracking-heavy, very long, etc.)
 */

import type { SearchResult } from "../schemas/config.schema.js";

export interface RankOptions {
  includeDomains?: string[];
  providerWeights?: Record<string, number>;
}

const DEFAULT_PROVIDER_WEIGHT = 1.0;

// Scoring constants — configurable in future versions
const SCORE_WEIGHTS = {
  upstreamRank: 10.0, // Higher rank = lower position number = higher score
  providerWeight: 2.0,
  domainMatch: 10.0,
  freshness: 3.0,
  metadataQuality: 2.0,
  urlQualityPenalty: -2.0,
};

/**
 * Rank search results by a composite score.
 * Returns results sorted by descending score with assigned position numbers.
 */
export function rankResults(results: SearchResult[], options: RankOptions = {}): SearchResult[] {
  const { includeDomains = [], providerWeights = {} } = options;

  const scored = results.map((result, index) => {
    let score = 0;

    // Upstream rank: earlier position = higher score
    const maxPosition = results.length || 1;
    score += SCORE_WEIGHTS.upstreamRank * ((maxPosition - index) / maxPosition);

    // Provider weight
    const providerWeight = providerWeights[result.provider] ?? DEFAULT_PROVIDER_WEIGHT;
    score += SCORE_WEIGHTS.providerWeight * providerWeight;

    // Domain match bonus
    if (includeDomains.length > 0) {
      const isMatch = includeDomains.some(
        (d) => result.domain === d.toLowerCase() || result.domain.endsWith("." + d.toLowerCase()),
      );
      if (isMatch) {
        score += SCORE_WEIGHTS.domainMatch;
      }
    }

    // Freshness bonus (if published_at is valid and recent)
    if (result.published_at) {
      try {
        const pubDate = new Date(result.published_at);
        const daysSincePublication = (Date.now() - pubDate.getTime()) / (1000 * 60 * 60 * 24);
        if (daysSincePublication <= 7) {
          score += SCORE_WEIGHTS.freshness;
        } else if (daysSincePublication <= 30) {
          score += SCORE_WEIGHTS.freshness * 0.5;
        }
      } catch {
        // Invalid date — no bonus
      }
    }

    // Metadata quality bonus
    if (result.snippet) score += SCORE_WEIGHTS.metadataQuality * 0.5;
    if (result.display_url) score += SCORE_WEIGHTS.metadataQuality * 0.3;
    if (result.language) score += SCORE_WEIGHTS.metadataQuality * 0.2;

    // URL quality penalty
    const url = result.url;
    if (url.includes("tracking") || url.includes("click") || url.includes("redirect")) {
      score += SCORE_WEIGHTS.urlQualityPenalty;
    }
    if (url.length > 200) {
      score += SCORE_WEIGHTS.urlQualityPenalty * 0.5;
    }

    return { result, score };
  });

  // Sort by score descending, then by original position (stable sort)
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.result.position - b.result.position;
  });

  // Reassign positions
  return scored.map((item, index) => ({
    ...item.result,
    position: index + 1,
    score: Math.round(item.score * 100) / 100,
  }));
}
