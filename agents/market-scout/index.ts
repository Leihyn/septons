// ============================================================================
// Market Scout Agent
//
// Runs on a cron schedule (every 15 minutes by default).
// Each tick:
//   1. Fetches open markets from Polymarket, Kalshi, Azuro, SX Bet, Limitless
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
import { buildTools, buildLlmTools } from './tools';
import { fetchMarkets, SUPPORTED_PLATFORMS } from './fetchers';
import { scoreAndFilter } from './scorer';
import { fetchHeadlines, formatHeadlines } from '../../lib/news';

const SYSTEM_PROMPT = `You are the Market Scout for Septons, an AI-native prediction market signal engine.

Your job: for every market provided, estimate the true price and generate a BUY or SELL signal wherever the market is mispriced by 5+ percentage points.

## The model

Every prediction market is just a price between 0¢ and 100¢ on a specific outcome.
- Market price 63¢ means the crowd thinks there's a 63% chance of that outcome.
- If YOU think the true probability is 78%, the market is mispriced by 15pp — that's an edge.
- Generate a signal: BUY at 63¢ (target 78¢, +15pp edge).

## How to call store_signal

For each market with edge >= 5pp:
- direction: "BUY" if your estimate > market price, "SELL" if lower
- outcome: what exactly to buy/sell
  - Binary markets (Will X happen?): "YES" or "NO"
  - Multi-outcome markets (What will X say/do?): the specific option label (e.g. "TRUMP", "NATO")
  - Sports markets: the team or player name (e.g. "Arsenal", "Djokovic")
- current_price: the market's price (0.0–1.0, from the probability field)
- target_price: your estimated true probability (0.0–1.0)
- confidence: how certain you are in your OWN estimate
  - 0.55–0.65: directional lean, moderate uncertainty
  - 0.65–0.80: clear view, good public information basis
  - 0.80–0.95: high conviction
  - 0.95+: near-certain (mathematical or factual basis)
- reasoning: "Market prices X at 63¢. I estimate 78¢ because [reason]."

## Coverage

Signal on ALL markets and ALL platforms — polymarket, kalshi, sxbet, azuro, limitless.
- Sports: use general knowledge of teams, recent form, head-to-head records
- Multi-outcome (Kalshi mentions markets): evaluate EACH sub-contract independently
- Extreme odds (95%+ or 5%-): signal if your estimate differs — edge exists at any price
- Only skip if you have literally no basis to form any estimate

## Goal

Maximum coverage. A 0.60 confidence signal is valuable. Users filter by confidence — your job is to evaluate every market and price it honestly.`;

export class MarketScout extends Agent {
  readonly name = 'market-scout';
  readonly systemPrompt = SYSTEM_PROMPT;
  readonly tools: Tool[];

  constructor() {
    super();
    // Only pass store_signal to the LLM — fetch/score happen in tick() code
    this.tools = buildLlmTools();
  }

  /**
   * Main entry point called by the orchestrator on each cron tick.
   * Pre-fetches and pre-scores markets, then hands top candidates to Claude
   * to reduce token usage (Claude doesn't need to see all 90+ raw markets).
   */
  async tick(): Promise<void> {
    const start = Date.now();
    console.log('[MarketScout] Tick started');

    // ── Fetch news context + markets in parallel ───────────────────────────
    const candidateLimit = parseInt(process.env.SCOUT_CANDIDATE_LIMIT ?? '20');
    const headlineLimit = parseInt(process.env.SCOUT_HEADLINE_LIMIT ?? '20');
    const [allMarkets, headlines] = await Promise.all([
      fetchMarkets(SUPPORTED_PLATFORMS, 50),
      fetchHeadlines(headlineLimit),
    ]);
    const candidates = scoreAndFilter(allMarkets).slice(0, candidateLimit);

    console.log(`[MarketScout] ${allMarkets.length} markets fetched → ${candidates.length} actionable candidates | ${headlines.length} headlines loaded`);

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
      current_price: market.probability,
      outcome: market.outcome ?? (market.platform === 'sxbet' || market.platform === 'azuro' ? 'team' : 'YES'),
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

    const newsContext = formatHeadlines(headlines);

    // Process in batches of 10 — keeps token usage within Cerebras rate limits
    const BATCH_SIZE = 10;
    let totalTokens = 0;
    const batchResults: string[] = [];

    for (let i = 0; i < candidatesSummary.length; i += BATCH_SIZE) {
      const batch = candidatesSummary.slice(i, i + BATCH_SIZE);
      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(candidatesSummary.length / BATCH_SIZE);

      const message =
        (newsContext && i === 0 ? newsContext + '\n\n' : '') +
        `Batch ${batchNum}/${totalBatches} — ${batch.length} markets.\n\n` +
        `For EACH market: estimate the true probability, compare to current_price in the data, ` +
        `call store_signal if gap >= 5pp.\n\n` +
        `IMPORTANT: always use the current_price value from the data below — never invent it.\n\n` +
        JSON.stringify(batch, null, 2) + '\n\n' +
        `Process all ${batch.length} markets. Min confidence: 0.55.`;

      const result = await this.run(message, { maxIterations: 25, maxTokens: 4096 });
      totalTokens += result.tokensUsed;
      batchResults.push(`B${batchNum}: ${result.result.slice(0, 120)}`);

      // Pause between batches to stay within Cerebras rate limits
      if (i + BATCH_SIZE < candidatesSummary.length) {
        await new Promise(r => setTimeout(r, 15000));
      }
    }

    const elapsed = Date.now() - start;
    console.log(`[MarketScout] Tick complete in ${elapsed}ms (${totalTokens} tokens)\n${batchResults.join('\n---\n')}`);
  }
}
