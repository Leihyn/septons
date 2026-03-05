// ============================================================================
// SX Bet Protocol Adapter
//
// SX Bet is a decentralized sports prediction exchange on SX Network (EVM).
// Markets are settled on-chain; order placement uses their REST API.
//
// Required env vars (trading):
//   SXBET_API_URL        — defaults to https://api.sx.bet
//   AGENT_WALLET_PRIVATE_KEY (live mode)
//
// Status: getMarketData and simulation are implemented.
//         Live order placement requires SX Network wallet + order signing.
// ============================================================================

import type {
  ProtocolAdapter,
  MarketState,
  BetParams,
  BetResult,
  ResolvedPosition,
} from './index';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';
const BASE_URL      = process.env.SXBET_API_URL ?? 'https://api.sx.bet';
const CHAIN_ID      = 4162; // SX Network mainnet

type SXMarket = {
  marketHash: string;
  gameTime: number;
  teamOneName?: string;
  teamTwoName?: string;
  sportLabel?: string;
  type?: number;
};

type SXOrder = {
  orderHash: string;
  marketHash: string;
  status: string;
  stake: string;
  payout: string;
};

export class SXBetAdapter implements ProtocolAdapter {
  readonly platform     = 'sxbet';
  readonly chainId      = CHAIN_ID;
  readonly currency     = 'SX';
  readonly agentAddress = process.env.SX_AGENT_ADDRESS ?? '0x0000000000000000000000000000000000000000';

  // ── Market data ───────────────────────────────────────────────────────────
  // Fetches the next upcoming moneyline market (type 226 = outright winner).
  // SX Bet is an order book, so probability defaults to 0.5 without live orders.

  async getMarketData(): Promise<MarketState> {
    const now = Date.now();

    try {
      const res = await fetch(`${BASE_URL}/markets?active=true&perPage=1&type=226`, {
        headers: { Accept: 'application/json' },
        signal:  AbortSignal.timeout(8000),
      });

      if (!res.ok) throw new Error(`SXBet ${res.status}`);

      const data = (await res.json()) as {
        data?: { markets?: SXMarket[] };
      };

      const market = data.data?.markets?.[0];
      if (!market || !market.gameTime) {
        return this._emptyMarket();
      }

      const closeTime     = market.gameTime * 1000;
      const secondsToClose = Math.max(0, Math.round((closeTime - now) / 1000));

      return {
        marketId:       market.marketHash,
        bettingOpen:    closeTime > now && secondsToClose > 60,
        secondsToClose,
        poolSplit:      { yes: 50, no: 50 }, // order book — no pool split
        totalPool:      0,
        currency:       this.currency,
      };
    } catch (err) {
      console.warn('[SXBet] getMarketData failed:', err);
      return this._emptyMarket();
    }
  }

  private _emptyMarket(): MarketState {
    return {
      marketId:       'none',
      bettingOpen:    false,
      secondsToClose: 0,
      poolSplit:      { yes: 50, no: 50 },
      totalPool:      0,
      currency:       this.currency,
    };
  }

  // ── Balance ───────────────────────────────────────────────────────────────

  async getBalance(): Promise<number> {
    if (IS_SIMULATION) return parseFloat(process.env.SIM_BALANCE_BNB ?? '1000');
    // TODO: query SX Network native balance via RPC
    return 0;
  }

  // ── Place bet ─────────────────────────────────────────────────────────────
  // SX Bet uses an EIP-712 signed order model — orders are signed off-chain
  // and submitted to their API. Live mode requires EIP-712 signing logic.

  async placeBet(params: BetParams): Promise<BetResult> {
    if (IS_SIMULATION) {
      console.log(`[SXBet][SIM] Would place ${params.direction} ${params.amount} ${this.currency}`);
      return { placed: true, txHash: null, simulation: true };
    }

    const market = await this.getMarketData();
    if (!market.bettingOpen) {
      return { placed: false, simulation: false, reason: 'Market not open for betting' };
    }

    // TODO: implement EIP-712 signed order submission
    // Requires: marketHash, maker address, takerAmount, makerAmount, expiry, salt
    // POST to /orders with { order, signature }
    console.warn('[SXBet] Live mode betting not yet implemented');
    return { placed: false, simulation: false, reason: 'Live mode betting not implemented' };
  }

  // ── Monitor positions ─────────────────────────────────────────────────────
  // positionIds = order hashes from the SX Bet order book.

  async monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]> {
    if (!positionIds.length || IS_SIMULATION) return [];

    const resolved: ResolvedPosition[] = [];

    for (const orderHash of positionIds) {
      try {
        const res = await fetch(`${BASE_URL}/orders/${orderHash}`, {
          headers: { Accept: 'application/json' },
          signal:  AbortSignal.timeout(8000),
        });

        if (!res.ok) continue;

        const data  = (await res.json()) as { data?: { order?: SXOrder } };
        const order = data.data?.order;
        if (!order) continue;

        if (order.status === 'FILLED' || order.status === 'SETTLED') {
          const payout = Number(order.payout ?? 0) / 1e18;
          const stake  = Number(order.stake  ?? 0) / 1e18;
          const won    = payout > stake;

          resolved.push({
            positionId: orderHash,
            outcome:    won ? 'won' : 'lost',
            pnl:        won ? payout - stake : -stake,
            claimable:  false, // SX Network settles on-chain automatically
          });
        }
      } catch {
        // skip
      }
    }

    return resolved;
  }

  // ── Claim winnings ────────────────────────────────────────────────────────
  // SX Network settles positions automatically on-chain — no manual claim step.

  async claimWinnings(_positionIds: string[]): Promise<string | null> {
    return null;
  }
}
