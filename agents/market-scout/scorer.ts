// ============================================================================
// Market Scout — Deterministic Market Scorer
//
// Produces a quantitative score for each market BEFORE Claude sees it.
// Claude uses these scores when deciding which markets to generate signals on.
// All logic here is rule-based — no LLM involved.
// ============================================================================

import type { NormalizedMarket } from './fetchers';

export interface MarketScore {
  market_id: string;
  platform: string;

  // Component scores (0–1 each)
  liquidity_score: number;   // based on volume_usd
  time_score: number;        // based on hours until close
  odds_skew: number;         // |probability - 0.5| — higher = more opinionated market

  // Composite (weighted average of components)
  composite_score: number;

  // Derived fields for Claude's context
  hours_to_close: number;
  is_actionable: boolean;    // passes minimum thresholds
}

// Minimum thresholds — markets below these are marked non-actionable
const MIN_VOLUME_USD   = 500;    // below this = too illiquid (Metaculus/Manifold exception below)
const MIN_HOURS        = 6;      // signals need time to act on
const MAX_HOURS        = 720;    // 30 days — ignore very-long-range markets

// Weights for composite score
const WEIGHTS = { liquidity: 0.4, time: 0.35, skew: 0.25 };

export function scoreMarket(market: NormalizedMarket): MarketScore {
  const now = Date.now();

  // ── Time score ──────────────────────────────────────────────────────────
  let hoursToClose = Infinity;
  if (market.closes_at) {
    hoursToClose = (new Date(market.closes_at).getTime() - now) / (1000 * 60 * 60);
  }

  // Normalise: 0 at 0h or >720h, peaks around 48–168h
  let timeScore = 0;
  if (hoursToClose > 0 && hoursToClose <= MAX_HOURS) {
    // Sigmoid-like curve: ramp up to 1.0 at 72h, stay high, drop towards MAX_HOURS
    timeScore = Math.min(1, hoursToClose / 72) * (1 - Math.max(0, (hoursToClose - 168) / MAX_HOURS));
    timeScore = Math.max(0, Math.min(1, timeScore));
  }

  // ── Liquidity score ──────────────────────────────────────────────────────
  // log10 scale: $1k → ~0.17, $10k → ~0.33, $100k → ~0.5, $1M → ~0.67, $10M → 1.0
  const effectiveVolume = market.volume_usd > 0 ? market.volume_usd : market.liquidity_usd;
  const liquidityScore = Math.min(1, Math.log10(Math.max(1, effectiveVolume)) / 7);

  // ── Odds skew ────────────────────────────────────────────────────────────
  // How far from 50/50. 0.5 skew = market fully resolved (1 outcome certain).
  // Claude prefers markets with *some* skew (signal) but not too much (no edge).
  const rawSkew = Math.abs(market.probability - 0.5);
  // Score peaks at 0.15–0.25 skew (15–25 pp from 50%), drops off either side
  const odds_skew = rawSkew;

  // ── Composite ─────────────────────────────────────────────────────────────
  const composite_score =
    WEIGHTS.liquidity * liquidityScore +
    WEIGHTS.time * timeScore +
    WEIGHTS.skew * Math.min(1, rawSkew / 0.25); // normalise skew 0–1

  // ── Actionability ─────────────────────────────────────────────────────────
  // SXBet is an order book — volume isn't in the basic endpoint, skip volume check.
  // Azuro reports volume in native tokens which can be low in USD terms.
  const skipVolumeCheck = market.platform === 'sxbet';
  const lowVolumeFloor  = market.platform === 'azuro';
  const volumeFloor     = lowVolumeFloor ? 100 : MIN_VOLUME_USD;
  const liquidityOk     = skipVolumeCheck || effectiveVolume >= volumeFloor;
  const timeOk = hoursToClose >= MIN_HOURS && hoursToClose <= MAX_HOURS;
  const is_actionable = liquidityOk && timeOk;

  return {
    market_id: market.id,
    platform: market.platform,
    liquidity_score: parseFloat(liquidityScore.toFixed(3)),
    time_score: parseFloat(timeScore.toFixed(3)),
    odds_skew: parseFloat(odds_skew.toFixed(3)),
    composite_score: parseFloat(composite_score.toFixed(3)),
    hours_to_close: parseFloat(hoursToClose.toFixed(1)),
    is_actionable,
  };
}

/**
 * Score all markets and return only actionable ones, sorted by composite score.
 */
export function scoreAndFilter(markets: NormalizedMarket[]): {
  market: NormalizedMarket;
  score: MarketScore;
}[] {
  return markets
    .map((market) => ({ market, score: scoreMarket(market) }))
    .filter(({ score }) => score.is_actionable)
    .sort((a, b) => b.score.composite_score - a.score.composite_score);
}
