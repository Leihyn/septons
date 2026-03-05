// ============================================================================
// Portfolio Manager Agent
//
// Autonomously maintains AI-recommended copy trading portfolios for users
// who have delegated their funds. Uses no reputation scores — instead,
// Claude reasons directly about trader history and signal alignment.
//
// Entry points:
//   rebalanceUser(address, traderAddresses)  triggered on-demand
//   rebalanceAll()                           daily cron
//   onSignal(signal)                         reacts to high-confidence signals
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import type { SignalNewEvent } from '../../core/types';
import { buildTools } from './tools';
import { db } from '../../lib/supabase';

const SYSTEM_PROMPT = `You are the Portfolio Manager for Septons, an AI-native prediction market platform.

Your job: maintain optimal copy trading portfolios for users who have delegated their funds.
You work from raw data — no composite scores, no formulas. Claude's reasoning IS the evaluation.

Process for each user:
1. Call get_current_portfolio to see what they currently have
2. Call get_active_signals to understand what the market intelligence system sees right now
3. For each trader in the current portfolio, call get_trader_stats to see their recent activity
4. Reason about thesis alignment: is each trader's open positions going WITH or AGAINST the signals?
5. Call update_allocation for traders whose thesis aligns with signals and have decent recent form
6. Call remove_allocation for traders whose positions contradict the signals or who have gone cold

Thesis alignment reasoning:
- If Scout signals YES on a market and a trader is currently long YES → aligned, keep/increase
- If Scout signals NO at 88% confidence and a trader is long YES → misaligned, reduce/remove
- If a trader has no open positions → neutral, hold unless recent win rate is poor
- Weight higher-confidence signals more heavily in your reasoning

Portfolio rules:
- 3–5 positions per user (diversification reduces concentration risk)
- No single trader above 40% allocation
- Total allocations ≤ 100%
- Be explicit in reasoning: cite the specific signal and the trader's specific open position

Return a concise summary:
- Traders evaluated, signals reviewed
- Who was kept (and why), who was removed (and why)
- Total allocation % for this user`;

export class PortfolioManager extends Agent {
  readonly name = 'portfolio-manager';
  readonly systemPrompt = SYSTEM_PROMPT;
  readonly tools: Tool[];

  constructor() {
    super();
    this.tools = buildTools();
  }

  // ── Per-user rebalance ───────────────────────────────────────────────────

  async rebalanceUser(userAddress: string, knownTraders: string[] = []): Promise<void> {
    console.log(`[PortfolioManager] Rebalancing portfolio for ${userAddress}`);

    const traderCtx = knownTraders.length
      ? `\n\nKnown traders to evaluate: ${knownTraders.join(', ')}`
      : '';

    const message =
      `Rebalance the copy trading portfolio for user: ${userAddress}${traderCtx}\n\n` +
      `Follow the full process: get_current_portfolio → get_active_signals → ` +
      `get_trader_stats for each tracked trader → update or remove allocations based on thesis alignment.`;

    await this.run(message, { maxIterations: 20, maxTokens: 4096 });
  }

  // ── Sweep all active delegators ──────────────────────────────────────────

  async rebalanceAll(): Promise<void> {
    console.log('[PortfolioManager] Daily rebalance started');

    const { data: rows, error } = await db
      .from('agent_allocations')
      .select('user_address, trader_address')
      .eq('is_active', true);

    if (error) {
      console.error('[PortfolioManager] Failed to fetch delegators:', error.message);
      return;
    }

    // Group trader addresses per user
    const byUser = new Map<string, string[]>();
    for (const row of rows ?? []) {
      const traders = byUser.get(row.user_address) ?? [];
      traders.push(row.trader_address);
      byUser.set(row.user_address, traders);
    }

    console.log(`[PortfolioManager] Rebalancing ${byUser.size} user(s)`);

    for (const [address, traders] of byUser) {
      try {
        await this.rebalanceUser(address, traders);
      } catch (err) {
        console.error(`[PortfolioManager] rebalanceUser(${address}) failed:`, err);
      }
    }

    console.log('[PortfolioManager] Daily rebalance complete');
  }

  // ── Signal reaction ──────────────────────────────────────────────────────

  async onSignal(event: SignalNewEvent): Promise<void> {
    const realMoneyPlatforms = ['polymarket', 'pancakeswap', 'azuro', 'drift', 'truthbounty'];
    if (!realMoneyPlatforms.includes(event.platform)) return;
    if (event.confidence < 0.80) return;

    console.log(`[PortfolioManager] High-confidence signal on ${event.platform} (${event.direction} @ ${event.confidence}) — triggering targeted review`);

    const { data: affected } = await db
      .from('agent_allocations')
      .select('user_address, trader_address')
      .eq('platform', event.platform)
      .eq('is_active', true);

    // Group by user
    const byUser = new Map<string, string[]>();
    for (const row of affected ?? []) {
      const traders = byUser.get(row.user_address) ?? [];
      traders.push(row.trader_address);
      byUser.set(row.user_address, traders);
    }

    if (!byUser.size) return;

    for (const [address, traders] of byUser) {
      await this.rebalanceUser(address, traders).catch(err =>
        console.error(`[PortfolioManager] Signal-triggered rebalance failed for ${address}:`, err)
      );
    }
  }
}
