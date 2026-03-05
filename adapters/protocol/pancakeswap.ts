// ============================================================================
// PancakeSwap Protocol Adapter
//
// Implements ProtocolAdapter for the PancakeSwap Prediction V2 contract on BSC.
// Wraps the existing chain.ts helpers and adds the DB reads needed for
// position resolution (direction is stored in agent_positions).
// ============================================================================

import {
  getCurrentEpoch,
  getRoundInfo,
  getWalletBalance,
  getAgentAddress,
  placeBullBet,
  placeBearBet,
  claimEpochs,
  isClaimable,
} from '../../agents/autonomous-trader/chain';
import { db } from '../../lib/supabase';
import type {
  ProtocolAdapter,
  MarketState,
  BetParams,
  BetResult,
  ResolvedPosition,
} from './index';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';
// Balance shown to Claude in simulation mode (no real wallet needed).
const SIM_BALANCE = parseFloat(process.env.SIM_BALANCE_BNB ?? '1.0');

export class PancakeSwapAdapter implements ProtocolAdapter {
  readonly platform = 'pancakeswap';
  readonly chainId = 56; // BSC mainnet
  readonly currency = 'BNB';

  get agentAddress(): string {
    return getAgentAddress();
  }

  // ── Market data ──────────────────────────────────────────────────────────

  async getMarketData(): Promise<MarketState> {
    const epoch = await getCurrentEpoch();
    const round = await getRoundInfo(epoch);
    return {
      marketId:     epoch.toString(),
      bettingOpen:  round.bettingOpen,
      secondsToClose: round.secondsToLock,
      poolSplit:    { yes: round.bullPct, no: round.bearPct },
      totalPool:    round.totalBnb,
      currency:     this.currency,
    };
  }

  // ── Balance ───────────────────────────────────────────────────────────────

  async getBalance(): Promise<number> {
    if (IS_SIMULATION) return SIM_BALANCE;
    const address = getAgentAddress() as `0x${string}`;
    if (address === '0x0000000000000000000000000000000000000000') return 0;
    return getWalletBalance(address);
  }

  // ── Place bet ─────────────────────────────────────────────────────────────
  // Does NOT record to DB — that's the tool's responsibility.

  async placeBet(params: BetParams): Promise<BetResult> {
    let txHash: string | null = null;

    if (!IS_SIMULATION) {
      const epoch = await getCurrentEpoch();
      txHash = (params.direction === 'BULL' || params.direction === 'YES')
        ? await placeBullBet(epoch, params.amount)
        : await placeBearBet(epoch, params.amount);
    }

    return { placed: true, txHash, simulation: IS_SIMULATION };
  }

  // ── Monitor positions ─────────────────────────────────────────────────────
  // positionIds = epoch numbers (strings).
  // Reads direction from agent_positions to determine win/loss.

  async monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]> {
    if (!positionIds.length) return [];

    const agentAddress = getAgentAddress();
    const resolved: ResolvedPosition[] = [];

    for (const epochStr of positionIds) {
      const epoch = BigInt(epochStr);
      const round = await getRoundInfo(epoch).catch(() => null);
      if (!round?.oracleCalled) continue; // not settled yet

      // Read direction + amount from DB
      const marketId = `${this.platform}-${epochStr}`;
      const { data: pos } = await db
        .from('agent_positions')
        .select('direction, amount')
        .eq('agent_wallet', agentAddress)
        .eq('market_id', marketId)
        .eq('status', 'open')
        .maybeSingle();

      if (!pos) continue;

      // Determine outcome from price movement
      const priceMoved = round.closePrice - round.lockPrice;
      const won =
        (pos.direction === 'BULL' && priceMoved > 0n) ||
        (pos.direction === 'BEAR' && priceMoved < 0n);

      // Calculate P&L
      let pnl = -pos.amount;
      if (won) {
        const totalBnb = Number(round.totalAmount) / 1e18;
        const sideBnb = pos.direction === 'BULL'
          ? Number(round.bullAmount) / 1e18
          : Number(round.bearAmount) / 1e18;
        const multiplier = sideBnb > 0 ? totalBnb / sideBnb : 1;
        pnl = pos.amount * multiplier * 0.97 - pos.amount; // 3% house fee
      }

      // Check if claimable on-chain (only for live mode)
      let claimable = false;
      if (!IS_SIMULATION && won && agentAddress !== '0x0000000000000000000000000000000000000000') {
        claimable = await isClaimable(epoch, agentAddress as `0x${string}`).catch(() => false);
      } else if (IS_SIMULATION) {
        claimable = won; // in sim, all wins are auto-claimable
      }

      resolved.push({
        positionId: epochStr,
        outcome:    won ? 'won' : 'lost',
        pnl:        parseFloat(pnl.toFixed(6)),
        claimable,
      });
    }

    return resolved;
  }

  // ── Claim winnings ────────────────────────────────────────────────────────
  // positionIds = epoch numbers (strings).
  // Returns tx hash, or null in simulation mode.

  async claimWinnings(positionIds: string[]): Promise<string | null> {
    if (!positionIds.length) return null;
    if (IS_SIMULATION) return null; // tools.ts marks as claimed without tx

    const agentAddress = getAgentAddress() as `0x${string}`;
    const epochs = positionIds.map(id => BigInt(id));

    const checks = await Promise.all(epochs.map(e => isClaimable(e, agentAddress)));
    const claimable = epochs.filter((_, i) => checks[i]);
    if (!claimable.length) return null;

    return claimEpochs(claimable);
  }
}
