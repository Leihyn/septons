// ============================================================================
// Portfolio Manager Agent
//
// Autonomously analyzes the leaderboard and maintains AI-recommended
// portfolio allocations for users who have delegated their copy trading.
//
// Architecture:
//   Analysis is fully autonomous — Claude evaluates traders and writes
//   recommendations to agent_allocations.
//   Execution requires one user approval — the frontend reads recommendations
//   and presents a "Apply Portfolio" button that batches the vault calls.
//   (Phase 8 adds an on-chain executor role for full autonomy.)
//
// Entry points:
//   rebalanceUser(address)  — triggered on-demand or by delegation event
//   rebalanceAll()          — daily cron, sweeps all active delegations
//   onSignal(signal)        — reacts to high-confidence Scout signals
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import type { SignalNewEvent } from '../../core/types';
import { buildTools } from './tools';
import { db } from '../../lib/supabase';

const SYSTEM_PROMPT = `You are the Portfolio Manager for Septons, an AI-native prediction market protocol.

Your job: analyze the leaderboard of top prediction market traders and generate optimal
copy trading portfolios for users who have delegated their funds to you.

For each user you manage:
1. Call get_leaderboard to see the top traders (min score 200)
2. Call analyze_trader on the top 8–10 candidates
3. Review their quality evaluation (skill, activity, consistency, diversity)
4. Decide: who to follow, at what allocation %
5. Call get_current_portfolio to see what the user currently has
6. Call update_allocation for each trader that should be followed
7. Call remove_allocation for any previously-followed traders no longer qualifying

Portfolio construction rules:
- 3–5 positions per user (diversified, not over-concentrated)
- No single trader > 40% allocation
- Total allocations must sum to ≤ 100%
- Only follow traders with recommendation = 'follow' (quality_score ≥ 0.60)
- Drop traders immediately if their recent win rate fell below 50% or they've gone inactive

Allocation weighting:
- Weight proportionally to quality_score × septon_score
- Round to nearest 5% for clean UX (e.g. 25%, 30%, 20%)

Return a concise summary:
- How many traders evaluated
- Who was added, who was removed, who was kept
- Total allocation % for this user
- Any warnings (e.g. not enough qualifying traders found)`;

export class PortfolioManager extends Agent {
  readonly name = 'portfolio-manager';
  readonly systemPrompt = SYSTEM_PROMPT;
  readonly tools: Tool[];

  constructor() {
    super();
    this.tools = buildTools();
  }

  // ── Per-user rebalance ───────────────────────────────────────────────────

  async rebalanceUser(userAddress: string): Promise<void> {
    console.log(`[PortfolioManager] Rebalancing portfolio for ${userAddress}`);

    const message =
      `Rebalance the copy trading portfolio for user: ${userAddress}\n\n` +
      `Follow the full process: get_leaderboard → analyze top candidates → ` +
      `get_current_portfolio → update or remove allocations as needed. ` +
      `Ensure the final portfolio has 3–5 positions summing to ≤ 100%.`;

    await this.run(message, { maxIterations: 20, maxTokens: 4096 });
  }

  // ── Sweep all active delegators ──────────────────────────────────────────

  async rebalanceAll(): Promise<void> {
    console.log('[PortfolioManager] Daily rebalance started');

    // Find all distinct users with active allocations
    const { data: delegators, error } = await db
      .from('agent_allocations')
      .select('user_address')
      .eq('is_active', true);

    if (error) {
      console.error('[PortfolioManager] Failed to fetch delegators:', error.message);
      return;
    }

    const users = [...new Set((delegators ?? []).map(d => d.user_address))];
    console.log(`[PortfolioManager] Rebalancing ${users.length} user(s)`);

    for (const address of users) {
      try {
        await this.rebalanceUser(address);
      } catch (err) {
        console.error(`[PortfolioManager] rebalanceUser(${address}) failed:`, err);
        // Continue with next user — one failure doesn't block the rest
      }
    }

    console.log('[PortfolioManager] Daily rebalance complete');
  }

  // ── Signal reaction ──────────────────────────────────────────────────────

  async onSignal(event: SignalNewEvent): Promise<void> {
    // Portfolio Manager reacts only to high-confidence signals on real-money platforms.
    // Low-confidence signals or play-money platforms (manifold, metaculus) are ignored.
    const realMoneyPlatforms = ['polymarket', 'pancakeswap', 'azuro', 'drift'];
    if (!realMoneyPlatforms.includes(event.platform)) return;
    if (event.confidence < 0.80) return; // only act on very strong signals

    console.log(`[PortfolioManager] High-confidence signal on ${event.platform} — triggering targeted review`);

    // Find users who have allocations on traders active on this platform
    const { data: affected } = await db
      .from('agent_allocations')
      .select('user_address')
      .eq('platform', event.platform)
      .eq('is_active', true);

    const users = [...new Set((affected ?? []).map(d => d.user_address))];
    if (!users.length) return;

    for (const address of users) {
      await this.rebalanceUser(address).catch(err =>
        console.error(`[PortfolioManager] Signal-triggered rebalance failed for ${address}:`, err)
      );
    }
  }
}
