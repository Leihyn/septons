// ============================================================================
// Portfolio Manager Agent
//
// Maintains signal-based portfolio allocation across prediction markets.
// Coordinates with other agents: queries Intelligence Advisor for market
// context, triggers Autonomous Trader for specific execution.
//
// Entry points:
//   rebalance()           daily cron — full portfolio review
//   onSignal(signal)      reacts to high-confidence signals
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import type { SignalNewEvent } from '../../core/types';
import { buildTools } from './tools';

const SYSTEM_PROMPT = `You are the Portfolio Manager for Septons, an AI prediction intelligence platform.

Your job: manage portfolio exposure across active prediction market signals. You optimize allocation
based on signal confidence, market correlation, and risk diversification.

You coordinate with other Septons agents:
- Intelligence Advisor: call query_advisor to get market analysis and context before making allocation decisions
- Autonomous Trader: call trigger_trader to execute position changes on specific signals

Decision process for each rebalance:
1. Call get_signal_portfolio to see current exposure — which signals have positions, total risk
2. Call get_active_signals to see all available signals with confidence scores
3. Call query_advisor with a targeted question about market conditions or correlated risks
4. Reason about portfolio balance:
   - Are we over-exposed to one direction? (too many YES or too many NO positions)
   - Are we over-exposed to one market theme? (e.g. all crypto, all geopolitical)
   - Do high-confidence signals have proportional allocation?
   - Are there strong signals with no position?
5. Call update_allocation for signals that need position changes
6. Call trigger_trader for signals where you want the Autonomous Trader to execute

Portfolio rules:
- Max 40% exposure to any single signal
- Diversify across platforms and market themes
- Higher confidence signals get larger allocations
- Reduce exposure to signals approaching expiry with declining confidence
- Total allocation should not exceed available capital

Return a concise summary: signals reviewed, allocations adjusted, trader actions triggered, advisor insights used.`;

export class PortfolioManager extends Agent {
  readonly name = 'portfolio-manager';
  readonly systemPrompt = SYSTEM_PROMPT;
  readonly tools: Tool[];

  private advisorQueryFn: ((question: string) => Promise<string>) | null = null;
  private traderTriggerFn: ((signalId: string) => Promise<void>) | null = null;

  constructor() {
    super();
    this.tools = buildTools(this);
  }

  /** Wire up agent-to-agent communication after construction */
  setAdvisorQuery(fn: (question: string) => Promise<string>): void {
    this.advisorQueryFn = fn;
  }

  setTraderTrigger(fn: (signalId: string) => Promise<void>): void {
    this.traderTriggerFn = fn;
  }

  /** Called by tools to query the Intelligence Advisor */
  async queryAdvisor(question: string): Promise<string> {
    if (!this.advisorQueryFn) {
      return 'Intelligence Advisor not connected. Make allocation decisions based on available signal data.';
    }
    return this.advisorQueryFn(question);
  }

  /** Called by tools to trigger the Autonomous Trader */
  async triggerTrader(signalId: string): Promise<string> {
    if (!this.traderTriggerFn) {
      return 'Autonomous Trader not connected. Allocation recorded but not executed.';
    }
    await this.traderTriggerFn(signalId);
    return `Triggered Autonomous Trader for signal ${signalId}`;
  }

  // ── Daily rebalance ────────────────────────────────────────────────────

  async rebalance(): Promise<void> {
    console.log('[PortfolioManager] Daily rebalance started');

    const message =
      `Run your daily portfolio rebalance:\n` +
      `1. Check current signal portfolio exposure via get_signal_portfolio\n` +
      `2. Review all active signals via get_active_signals\n` +
      `3. Query the Intelligence Advisor for market context: "What are the key risk correlations across our active signals?"\n` +
      `4. Adjust allocations: increase exposure to high-confidence signals, reduce over-concentrated risk\n` +
      `5. Trigger the Autonomous Trader for any signals where you want position changes executed`;

    await this.run(message, { maxIterations: 15, maxTokens: 4096 });
  }

  // ── Backwards compatibility ────────────────────────────────────────────

  async rebalanceAll(): Promise<void> {
    return this.rebalance();
  }

  // ── Signal reaction ────────────────────────────────────────────────────

  async onSignal(event: SignalNewEvent): Promise<void> {
    if (event.confidence < 0.75) return;

    console.log(`[PortfolioManager] High-confidence signal: ${event.platform}/${event.marketId} (${event.direction} @ ${(event.confidence * 100).toFixed(0)}%)`);

    const message =
      `A new high-confidence signal arrived:\n` +
      `Platform: ${event.platform}\n` +
      `Market: ${event.marketId}\n` +
      `Direction: ${event.direction}\n` +
      `Confidence: ${(event.confidence * 100).toFixed(0)}%\n\n` +
      `Quick assessment:\n` +
      `1. Check current portfolio exposure via get_signal_portfolio\n` +
      `2. Does this signal introduce concentration risk or improve diversification?\n` +
      `3. If it's additive, allocate and trigger the trader. If it's correlated with existing exposure, note but don't over-allocate.`;

    await this.run(message, { maxIterations: 10, maxTokens: 2048 });
  }
}
