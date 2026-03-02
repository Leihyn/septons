// ============================================================================
// Portfolio Manager — Trader Evaluator
//
// Deterministic quality scoring for leaderboard traders.
// Claude reads these scores to decide who to follow and at what weight.
//
// Keeps the same philosophy as market-scout/scorer.ts: heavy lifting happens
// here in code; Claude only applies judgment on top.
// ============================================================================

export interface TraderStats {
  address: string;
  username?: string;
  septon_score: number;
  win_rate: number;          // 0–1
  total_bets: number;
  recent_bets: number;       // bets in last 30 days
  recent_wins: number;       // wins in last 30 days
  platform_count: number;    // number of distinct platforms
  volume_bnb: number;
  last_bet_days_ago: number; // days since most recent bet
}

export interface TraderQuality {
  address: string;
  username?: string;

  // Component scores (0–1)
  skill_score: number;       // SeptonScore normalised (900 = max)
  activity_score: number;    // recent bets per week
  consistency_score: number; // recent win rate vs overall win rate
  diversity_score: number;   // platform count normalised

  // Composite
  quality_score: number;

  // Actionability
  is_active: boolean;        // bet in last 30 days
  meets_minimum: boolean;    // score ≥ 200 AND total_bets ≥ 10 AND recent_bets ≥ 3
  recommendation: 'follow' | 'watch' | 'avoid';
  reasoning: string;
}

const WEIGHTS = {
  skill:       0.40,
  activity:    0.25,
  consistency: 0.20,
  diversity:   0.15,
};

export function evaluateTrader(stats: TraderStats): TraderQuality {
  // ── Skill score ─────────────────────────────────────────────────────────
  // SeptonScore 0–900 → 0–1. Elite traders (≥ 900) = 1.0
  const skill_score = Math.min(1, stats.septon_score / 900);

  // ── Activity score ───────────────────────────────────────────────────────
  // Target: ≥ 7 bets/week over 30 days = 30 bets → 1.0
  const activity_score = Math.min(1, stats.recent_bets / 30);

  // ── Consistency score ────────────────────────────────────────────────────
  // Compares recent win rate to overall win rate.
  // If they're the same or better → 1.0. Worse → lower.
  const overall_wr = stats.win_rate;
  const recent_wr  = stats.recent_bets > 0
    ? stats.recent_wins / stats.recent_bets
    : overall_wr;

  // Normalise: 0 means recent WR is much worse than lifetime, 1 means same or better
  const wr_diff = recent_wr - overall_wr; // can be negative
  const consistency_score = Math.max(0, Math.min(1, 0.5 + wr_diff * 5));

  // ── Platform diversity ────────────────────────────────────────────────────
  // 1 platform = 0.33, 2 = 0.67, 3+ = 1.0
  const diversity_score = Math.min(1, stats.platform_count / 3);

  // ── Composite ─────────────────────────────────────────────────────────────
  const quality_score =
    WEIGHTS.skill       * skill_score +
    WEIGHTS.activity    * activity_score +
    WEIGHTS.consistency * consistency_score +
    WEIGHTS.diversity   * diversity_score;

  // ── Actionability gates ────────────────────────────────────────────────────
  const is_active    = stats.last_bet_days_ago <= 30;
  const meets_minimum =
    stats.septon_score >= 200 &&
    stats.total_bets   >= 10  &&
    stats.recent_bets  >= 3;

  // ── Recommendation ─────────────────────────────────────────────────────────
  let recommendation: 'follow' | 'watch' | 'avoid';
  let reasoning: string;

  if (!is_active) {
    recommendation = 'avoid';
    reasoning = `Inactive — last bet was ${stats.last_bet_days_ago} days ago.`;
  } else if (!meets_minimum) {
    recommendation = 'avoid';
    reasoning = `Below minimums (score: ${stats.septon_score}, recent bets: ${stats.recent_bets}).`;
  } else if (quality_score >= 0.60 && recent_wr >= 0.52) {
    recommendation = 'follow';
    reasoning = `Quality ${(quality_score * 100).toFixed(0)}/100 — strong recent performance (${(recent_wr * 100).toFixed(0)}% recent WR).`;
  } else if (quality_score >= 0.40) {
    recommendation = 'watch';
    reasoning = `Quality ${(quality_score * 100).toFixed(0)}/100 — decent but not yet follow-worthy.`;
  } else {
    recommendation = 'avoid';
    reasoning = `Quality ${(quality_score * 100).toFixed(0)}/100 — insufficient edge.`;
  }

  return {
    address: stats.address,
    username: stats.username,
    skill_score:       parseFloat(skill_score.toFixed(3)),
    activity_score:    parseFloat(activity_score.toFixed(3)),
    consistency_score: parseFloat(consistency_score.toFixed(3)),
    diversity_score:   parseFloat(diversity_score.toFixed(3)),
    quality_score:     parseFloat(quality_score.toFixed(3)),
    is_active,
    meets_minimum,
    recommendation,
    reasoning,
  };
}

/**
 * Given a list of evaluated traders, compute portfolio weights (basis points).
 * Weights are proportional to quality_score × septon_score.
 * Returns only traders recommended as 'follow', capped at 5 positions,
 * with allocations summing to ≤ 10_000 bps (100%).
 */
export function computeAllocations(
  traders: TraderQuality[],
  traderStats: Map<string, TraderStats>
): { address: string; allocation_bps: number; quality_score: number }[] {
  const candidates = traders
    .filter(t => t.recommendation === 'follow')
    .slice(0, 5); // max 5 positions

  if (candidates.length === 0) return [];

  // Raw weight = quality_score × septon_score
  const weights = candidates.map(t => ({
    address: t.address,
    quality_score: t.quality_score,
    raw_weight: t.quality_score * (traderStats.get(t.address)?.septon_score ?? 0),
  }));

  const totalWeight = weights.reduce((s, w) => s + w.raw_weight, 0);
  if (totalWeight === 0) return [];

  const MAX_SINGLE_BPS = 4000; // 40% cap per trader
  const TOTAL_BPS      = 10_000;

  return weights.map(w => {
    const raw_bps = Math.round((w.raw_weight / totalWeight) * TOTAL_BPS);
    const capped  = Math.min(raw_bps, MAX_SINGLE_BPS);
    // Round to nearest 100 bps (1%) for clean UX
    const rounded = Math.round(capped / 100) * 100;
    return {
      address:       w.address,
      allocation_bps: Math.max(1000, rounded), // floor 10%
      quality_score: w.quality_score,
    };
  });
}
