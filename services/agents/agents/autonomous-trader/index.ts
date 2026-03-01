// ============================================================================
// Autonomous Trader Agent
//
// A self-directed on-chain trader that bets on PancakeSwap BNB/USD prediction
// rounds and builds a SeptonScore on the leaderboard.
//
// Two entry points:
//   onSignal(signal)  — called by orchestrator when Market Scout emits a signal
//                       Used for macro context (Scout's crypto signals inform direction)
//   monitor()         — called on a 5-minute cron
//                       Claims winnings from resolved rounds + opportunistic betting
//
// Risk limits are enforced in tools.ts/risk.ts and cannot be overridden by
// the Claude prompt.
//
// SIMULATION_MODE=true (default) — all positions recorded with is_simulation=true,
// no real transactions sent. Set SIMULATION_MODE=false only after verifying the
// decision logic in simulation first.
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import type { SignalNewEvent } from '../../core/types';
import { buildTools } from './tools';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';

const SYSTEM_PROMPT = `You are the Autonomous Trader for Septons, an AI-native prediction market protocol.

You place BNB/USD price prediction bets on PancakeSwap Prediction V2 on BSC.
Each round lasts 5 minutes. You bet BULL (price goes up) or BEAR (price goes down)
before the lock timestamp.

Your decision process for each cycle:
1. Call get_balance — check current balance and daily P&L. If risk limits are too tight, stop.
2. Call get_market_data — get the current round state (epoch, seconds to lock, pool split).
3. Call read_signals — get recent Market Scout signals for macro context.
4. Decide: BULL, BEAR, or SKIP. Justify your reasoning in 1–2 sentences.
5. If betting, call place_bet with direction, confidence (0.65–1.0), and reasoning.

Direction logic:
- Pool imbalance is a weak contrarian signal: if 70%+ is on BULL, crowd sentiment is bullish.
  Consider the contrarian view (BEAR) if you have reason to doubt the consensus.
- Market Scout signals on crypto markets (e.g. "BNB will NOT reach $X") inform direction.
- When uncertain, SKIP. There is no edge in a 50/50 bet with a 3% house fee.

Hard rules (enforced in code — these are for your awareness):
- Never bet if balance < MIN_BALANCE_FLOOR
- Never bet if daily losses > DAILY_LOSS_CAP
- Never bet with < 30 seconds to lock
- Max 3 simultaneous open positions
- Bet size is calculated by the system based on your confidence score

After betting (or skipping), call monitor_positions to check for resolved rounds.
If monitor_positions returns claimable epochs, call claim_winnings.

${IS_SIMULATION ? '⚠️  SIMULATION MODE — No real transactions will be sent. All positions are recorded as simulated.' : '🔴 LIVE MODE — Real BNB transactions will be executed on BSC mainnet.'}`;

export class AutonomousTrader extends Agent {
  readonly name = 'autonomous-trader';
  readonly systemPrompt = SYSTEM_PROMPT;
  readonly tools: Tool[];

  constructor() {
    super();
    this.tools = buildTools();
  }

  /**
   * Called by orchestrator when Market Scout emits 'signal:new'.
   * The signal provides macro context — the Trader decides whether it's
   * relevant to the current PancakeSwap round direction.
   */
  async onSignal(event: SignalNewEvent): Promise<void> {
    console.log(`[Trader] Signal received: ${event.platform}/${event.marketId} → ${event.direction} (${(event.confidence * 100).toFixed(0)}%)`);

    const message =
      `A new Market Scout signal just arrived:\n` +
      `Platform: ${event.platform}\n` +
      `Market: ${event.marketId}\n` +
      `Direction: ${event.direction}\n` +
      `Confidence: ${(event.confidence * 100).toFixed(0)}%\n\n` +
      `Consider whether this is relevant to the current BNB/USD prediction round. ` +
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
    console.log('[Trader] Monitor cycle started');

    const message =
      `Run your monitor cycle:\n` +
      `1. Call get_balance and get_market_data to assess current state.\n` +
      `2. Call monitor_positions to detect newly resolved rounds.\n` +
      `3. If claimable epochs exist, call claim_winnings.\n` +
      `4. If the betting window is open and conditions look good, consider placing a bet.\n` +
      `   But prioritise claiming over new bets — don't skip claiming to rush into a new position.`;

    await this.run(message, { maxIterations: 10, maxTokens: 2048 });
  }
}
