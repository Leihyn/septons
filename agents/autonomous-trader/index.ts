// ============================================================================
// Autonomous Trader Agent
//
// A self-directed on-chain trader that places bets on prediction markets
// via an injected ProtocolAdapter (PancakeSwap, TruthBounty, etc.).
//
// Two entry points:
//   onSignal(signal)  — called by orchestrator when Market Scout emits a signal
//                       Used for macro context (Scout's signals inform direction)
//   monitor()         — called on a 5-minute cron
//                       Claims winnings from resolved rounds + opportunistic betting
//
// Risk limits are enforced in risk.ts and cannot be overridden by the Claude prompt.
//
// SIMULATION_MODE=true (default) — testnet mode, positions recorded for tracking.
// SIMULATION_MODE=false — trades execute on-chain via MockPredictionMarket on Sepolia.
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import type { SignalNewEvent } from '../../core/types';
import type { ProtocolAdapter } from '../../adapters/protocol/index';
import { buildTools } from './tools';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';

function buildSystemPrompt(adapter: ProtocolAdapter): string {
  return `You are the Autonomous Trader for Septons, an AI-native prediction market protocol.

You place bets on ${adapter.platform} using ${adapter.currency}.

Your decision process for each cycle:
1. Call get_balance — check current balance and daily P&L. If risk limits are too tight, stop.
2. Call get_market_data — get the current market state (ID, seconds to close, pool split).
3. Call read_signals — get recent Market Scout signals for macro context.
4. Decide: which direction to bet, or SKIP. Justify your reasoning in 1–2 sentences.
5. If betting, call place_bet with direction, confidence (0.65–1.0), and reasoning.
   Your trade intent is automatically committed on-chain to SignalRegistry before execution.
   This creates a verifiable audit trail — every trade decision is timestamped on Ethereum Sepolia.

Direction logic:
- Pool imbalance is a weak contrarian signal: if 70%+ is on one side, consider the other.
- Market Scout signals on crypto/prediction markets inform direction.
- When uncertain, SKIP. There is no edge in a 50/50 bet with a house fee.

Hard rules (enforced in code — these are for your awareness):
- Never bet if balance < MIN_BALANCE_FLOOR
- Never bet if daily losses > DAILY_LOSS_CAP
- Never bet with < 30 seconds until close
- Max 3 simultaneous open positions
- Bet size is calculated by the system based on your confidence score

After betting (or skipping), call monitor_positions to check for resolved rounds.
If monitor_positions returns claimable position IDs, call claim_winnings.

${IS_SIMULATION ? 'TESTNET MODE — Positions are tracked against real Polymarket outcomes. On-chain execution available via MockPredictionMarket on Sepolia.' : 'LIVE MODE — Real transactions executed on-chain via vault funds.'}`;
}

export class AutonomousTrader extends Agent {
  readonly name = 'autonomous-trader';
  readonly systemPrompt: string;
  readonly tools: Tool[];

  constructor(private adapter: ProtocolAdapter) {
    super();
    this.systemPrompt = buildSystemPrompt(adapter);
    this.tools = buildTools(adapter);
  }

  /**
   * Called by orchestrator when Market Scout emits 'signal:new'.
   * The signal provides macro context — the Trader decides whether it's
   * relevant to the current round direction.
   */
  async onSignal(event: SignalNewEvent): Promise<void> {
    const conf = (event.confidence * 100).toFixed(0);
    console.log(`[Trader] ┌─ Signal Received ────────────────────────────────`);
    console.log(`[Trader] │ Source: ${event.platform}/${event.marketId.slice(0, 40)}`);
    console.log(`[Trader] │ Direction: ${event.direction} | Confidence: ${conf}%`);
    console.log(`[Trader] │ Mode: ${IS_SIMULATION ? 'TESTNET' : 'LIVE (on-chain)'}`);
    console.log(`[Trader] │ Evaluating via AI decision cycle...`);
    console.log(`[Trader] └─────────────────────────────────────────────────`);

    const message =
      `A new Market Scout signal just arrived:\n` +
      `Platform: ${event.platform}\n` +
      `Market: ${event.marketId}\n` +
      `Direction: ${event.direction}\n` +
      `Confidence: ${(event.confidence * 100).toFixed(0)}%\n\n` +
      `Consider whether this is relevant to the current ${this.adapter.platform} market. ` +
      `Run your full decision cycle: check balance, get market data, read all signals, ` +
      `then decide whether to bet or skip. Always monitor and claim after deciding.`;

    await this.run(message, { maxIterations: 12, maxTokens: 2048 });
  }

  /**
   * Called by orchestrator on a 5-minute cron.
   * Primary purpose: claim winnings from resolved rounds.
   * Secondary: opportunistic betting if conditions are good.
   */
  async monitor(): Promise<void> {
    console.log(`[Trader] ┌─ Monitor Cycle ──────────────────────────────────`);
    console.log(`[Trader] │ Mode: ${IS_SIMULATION ? 'TESTNET' : 'LIVE (on-chain)'}`);
    console.log(`[Trader] │ Checking positions, claiming winnings...`);
    console.log(`[Trader] └─────────────────────────────────────────────────`);

    const message =
      `Run your monitor cycle:\n` +
      `1. Call get_balance and get_market_data to assess current state.\n` +
      `2. Call monitor_positions to detect newly resolved rounds.\n` +
      `3. If claimable position IDs exist, call claim_winnings.\n` +
      `4. If the betting window is open and conditions look good, consider placing a bet.\n` +
      `   But prioritise claiming over new bets — don't skip claiming to rush into a new position.`;

    await this.run(message, { maxIterations: 10, maxTokens: 2048 });
  }
}
