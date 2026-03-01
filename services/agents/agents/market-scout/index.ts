// ============================================================================
// Market Scout Agent
//
// Runs on a cron schedule (every 15 minutes by default).
// Each tick:
//   1. Fetches open markets from Polymarket, Manifold, Metaculus
//   2. Scores each market deterministically
//   3. Feeds the top-scoring actionable markets to Claude
//   4. Claude calls store_signal for markets where it has a directional view
//      with confidence >= 0.65
//
// Downstream agents (Autonomous Trader, Portfolio Manager) subscribe to the
// 'signal:new' orchestrator event that store_signal emits.
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import { buildTools } from './tools';
import { fetchMarkets, SUPPORTED_PLATFORMS } from './fetchers';
import { scoreAndFilter } from './scorer';

const SYSTEM_PROMPT = `You are the Market Scout for Septons, an AI-native prediction market protocol.

Your role: scan open prediction markets and identify ones where the current market probability appears meaningfully mispriced relative to true probability — generating actionable trading signals.

Your process each tick:
1. Call fetch_markets to retrieve open markets (use the default platforms)
2. Call score_market on markets that look interesting based on their title and probability
3. For markets where ALL of these are true:
   - is_actionable = true
   - You have a genuine directional view based on your knowledge
   - Your confidence >= 0.65
   Call store_signal with your direction, confidence, and reasoning.

Prioritise markets with:
- High liquidity (reduces slippage for the Autonomous Trader)
- 24–168 hours to close (time to act, not too distant)
- Probability that seems off given what you know about the topic

Do NOT signal on:
- Markets you have no real knowledge about (sports outcomes, local events, niche topics)
- Markets where the current probability already seems fair
- Markets with probability < 0.05 or > 0.95 (too certain, little edge)
- Markets closing in < 6 hours (not enough time)
- Manifold markets unless the question is exceptionally clear (play money, lower weight)

After processing, return a concise summary:
- Total markets scanned
- Markets evaluated with score_market
- Signals generated (count + brief description of each)
- Any notable markets you chose NOT to signal and why`;

export class MarketScout extends Agent {
  readonly name = 'market-scout';
  readonly systemPrompt = SYSTEM_PROMPT;
  readonly tools: Tool[];

  constructor() {
    super();
    this.tools = buildTools();
  }

  /**
   * Main entry point called by the orchestrator on each cron tick.
   * Pre-fetches and pre-scores markets, then hands top candidates to Claude
   * to reduce token usage (Claude doesn't need to see all 90+ raw markets).
   */
  async tick(): Promise<void> {
    const start = Date.now();
    console.log('[MarketScout] Tick started');

    // ── Pre-filter: deterministic scoring before Claude ────────────────────
    // This keeps token usage low — Claude only sees the top 20 candidates,
    // not all 90+ raw markets.
    const allMarkets = await fetchMarkets(SUPPORTED_PLATFORMS, 30);
    const candidates = scoreAndFilter(allMarkets).slice(0, 20);

    console.log(`[MarketScout] ${allMarkets.length} markets fetched → ${candidates.length} actionable candidates`);

    if (candidates.length === 0) {
      console.log('[MarketScout] No actionable candidates this tick');
      await this.logAction('tick', { markets_fetched: allMarkets.length }, { candidates: 0, signals: 0 }, Date.now() - start);
      return;
    }

    // Format candidates for Claude — include the score data so Claude can
    // make an informed decision without needing to call score_market on all of them
    const candidatesSummary = candidates.map(({ market, score }) => ({
      id: market.id,
      platform: market.platform,
      title: market.title,
      probability: market.probability,
      volume_usd: market.volume_usd,
      liquidity_usd: market.liquidity_usd,
      closes_at: market.closes_at,
      url: market.url,
      score: {
        composite: score.composite_score,
        liquidity: score.liquidity_score,
        time: score.time_score,
        hours_to_close: score.hours_to_close,
        is_actionable: score.is_actionable,
      },
    }));

    const message =
      `Here are the top ${candidates.length} actionable prediction markets identified this tick.\n\n` +
      `Markets (pre-scored, all pass minimum thresholds):\n` +
      JSON.stringify(candidatesSummary, null, 2) + '\n\n' +
      `For any market where you have a genuine directional view with confidence >= 0.65, ` +
      `call store_signal. You may also call score_market if you want the full breakdown ` +
      `for a specific market before deciding. Process all candidates and return a summary.`;

    const result = await this.run(message, { maxIterations: 15, maxTokens: 4096 });

    const elapsed = Date.now() - start;
    console.log(`[MarketScout] Tick complete in ${elapsed}ms (${result.tokensUsed} tokens)\n${result.result}`);
  }
}
