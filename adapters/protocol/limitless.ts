// ============================================================================
// Limitless Protocol Adapter
//
// Limitless is a prediction market platform on Base chain (USDC-denominated).
// Markets are settled on-chain via AMM-style pools queried through a subgraph.
//
// Required env vars:
//   LIMITLESS_SUBGRAPH_URL   — The Graph endpoint for Limitless market data
//   LIMITLESS_RPC_URL        — Base chain JSON-RPC endpoint (live mode)
//   AGENT_WALLET_PRIVATE_KEY — (live mode only)
//
// Status: getMarketData and simulation are implemented.
//         Live execution requires Limitless market contract ABI + viem wallet.
// ============================================================================

import type {
  ProtocolAdapter,
  MarketState,
  BetParams,
  BetResult,
  ResolvedPosition,
} from './index';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';
const CHAIN_ID      = 8453; // Base mainnet

type LimitlessMarketRaw = {
  id: string;
  title?: string;
  outcomePrices?: string[];
  collateralAmount?: string;
  deadline?: string;
  resolved?: boolean;
};

type LimitlessPosition = {
  id: string;
  market: { id: string };
  outcome: string;
  collateral: string;
  payout?: string;
  resolved: boolean;
};

export class LimitlessAdapter implements ProtocolAdapter {
  readonly platform     = 'limitless';
  readonly chainId      = CHAIN_ID;
  readonly currency     = 'USDC';
  readonly agentAddress = process.env.LIMITLESS_AGENT_ADDRESS ?? '0x0000000000000000000000000000000000000000';

  // ── Market data ───────────────────────────────────────────────────────────
  // Queries the Limitless subgraph for the highest-liquidity open market.

  async getMarketData(): Promise<MarketState> {
    const subgraphUrl = process.env.LIMITLESS_SUBGRAPH_URL;
    if (!subgraphUrl) {
      console.warn('[Limitless] LIMITLESS_SUBGRAPH_URL not set — returning empty market');
      return this._emptyMarket();
    }

    const query = `{
      markets(
        first: 1
        where: { resolved: false }
        orderBy: collateralAmount
        orderDirection: desc
      ) {
        id
        title
        outcomePrices
        collateralAmount
        deadline
        resolved
      }
    }`;

    try {
      const res = await fetch(subgraphUrl, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ query }),
        signal:  AbortSignal.timeout(8000),
      });

      if (!res.ok) throw new Error(`Limitless subgraph ${res.status}`);

      const json    = (await res.json()) as { data?: { markets: LimitlessMarketRaw[] } };
      const market  = json.data?.markets?.[0];
      if (!market) return this._emptyMarket();

      const prices  = market.outcomePrices ?? ['0.5', '0.5'];
      const probYes = Math.max(0.01, Math.min(0.99, parseFloat(prices[0]) || 0.5));
      const probNo  = Math.max(0.01, Math.min(0.99, parseFloat(prices[1]) || 1 - probYes));

      const now            = Date.now();
      const closeMs        = market.deadline ? new Date(market.deadline).getTime() : now;
      const secondsToClose = Math.max(0, Math.round((closeMs - now) / 1000));
      const totalPool      = Number(market.collateralAmount ?? 0) / 1e6; // USDC 6 decimals

      return {
        marketId:       market.id,
        bettingOpen:    closeMs > now && secondsToClose > 60,
        secondsToClose,
        poolSplit:      {
          yes: Math.round(probYes * 100),
          no:  Math.round(probNo  * 100),
        },
        totalPool,
        currency: this.currency,
      };
    } catch (err) {
      console.warn('[Limitless] getMarketData failed:', err);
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
    // TODO: query USDC balance on Base via viem + LIMITLESS_RPC_URL
    return 0;
  }

  // ── Place bet ─────────────────────────────────────────────────────────────
  // Calls the Limitless market contract's buy() function with the selected outcome.

  async placeBet(params: BetParams): Promise<BetResult> {
    if (IS_SIMULATION) {
      console.log(`[Limitless][SIM] Would place ${params.direction} $${params.amount} USDC on Limitless`);
      return { placed: true, txHash: null, simulation: true };
    }

    const market = await this.getMarketData();
    if (!market.bettingOpen) {
      return { placed: false, simulation: false, reason: 'Market not open for betting' };
    }

    const rpcUrl = process.env.LIMITLESS_RPC_URL;
    if (!rpcUrl) {
      return { placed: false, simulation: false, reason: 'LIMITLESS_RPC_URL not configured' };
    }

    // TODO: implement viem-based buy() call
    // Requires: market contract address, outcome index (0=YES, 1=NO), collateral amount, min shares out
    console.warn('[Limitless] Live mode betting not yet implemented');
    return { placed: false, simulation: false, reason: 'Live mode betting not implemented' };
  }

  // ── Monitor positions ─────────────────────────────────────────────────────
  // positionIds = Limitless position IDs from the subgraph.

  async monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]> {
    if (!positionIds.length) return [];

    const subgraphUrl = process.env.LIMITLESS_SUBGRAPH_URL;
    if (!subgraphUrl) return [];

    const query = `{
      positions(where: { id_in: [${positionIds.map(id => `"${id}"`).join(',')}] }) {
        id
        market { id }
        outcome
        collateral
        payout
        resolved
      }
    }`;

    try {
      const res  = await fetch(subgraphUrl, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ query }),
        signal:  AbortSignal.timeout(8000),
      });

      const json      = (await res.json()) as { data?: { positions: LimitlessPosition[] } };
      const positions = json.data?.positions ?? [];

      return positions
        .filter(p => p.resolved)
        .map(p => {
          const payout     = Number(p.payout   ?? 0) / 1e6;
          const collateral = Number(p.collateral ?? 0) / 1e6;
          const won        = payout > 0;

          return {
            positionId: p.id,
            outcome:    won ? 'won' : 'lost',
            pnl:        won ? payout - collateral : -collateral,
            claimable:  false, // auto-settled by Limitless contracts
          } as ResolvedPosition;
        });
    } catch (err) {
      console.warn('[Limitless] monitorPositions subgraph query failed:', err);
      return [];
    }
  }

  // ── Claim winnings ────────────────────────────────────────────────────────
  // Limitless settles positions automatically on-chain.

  async claimWinnings(_positionIds: string[]): Promise<string | null> {
    return null;
  }
}
