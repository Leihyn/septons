// ============================================================================
// Azuro Protocol Adapter
//
// Implements ProtocolAdapter for the Azuro sports prediction market.
// Azuro is a decentralized sports betting protocol on Polygon and Gnosis Chain.
//
// Required env vars:
//   AZURO_SUBGRAPH_URL   — The Graph endpoint for Azuro market data
//   AZURO_CHAIN_ID       — 137 (Polygon) or 100 (Gnosis), defaults to 137
//   AZURO_RPC_URL        — JSON-RPC endpoint for the target chain
//   AGENT_WALLET_PRIVATE_KEY (live mode)
//
// Status: scaffold — getMarketData and placeBet simulation are implemented.
//         Live execution requires Azuro LP contract ABI + viem wallet.
// ============================================================================

import type {
  ProtocolAdapter,
  MarketState,
  BetParams,
  BetResult,
  ResolvedPosition,
} from './index';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';
const CHAIN_ID = parseInt(process.env.AZURO_CHAIN_ID ?? '137');

// Azuro condition states (from their subgraph schema)
type AzuroCondition = {
  conditionId: string;
  status: string;
  outcomes: { outcomeId: string; currentOdds: string }[];
  game: { startsAt: string; sport: { name: string }; league: { name: string } };
  totalNetBets: string;
};

export class AzuroAdapter implements ProtocolAdapter {
  readonly platform = 'azuro';
  readonly chainId = CHAIN_ID;
  readonly currency = CHAIN_ID === 100 ? 'XDAI' : 'MATIC';

  get agentAddress(): string {
    // In live mode, derive from AGENT_WALLET_PRIVATE_KEY
    return process.env.AZURO_AGENT_ADDRESS ?? '0x0000000000000000000000000000000000000000';
  }

  // ── Market data ──────────────────────────────────────────────────────────
  // Queries the Azuro subgraph for the next open condition.
  // A "condition" in Azuro = a single market (e.g. team A vs team B, match winner).

  async getMarketData(): Promise<MarketState> {
    const subgraphUrl = process.env.AZURO_SUBGRAPH_URL;
    if (!subgraphUrl) {
      console.warn('[Azuro] AZURO_SUBGRAPH_URL not set — returning empty market');
      return {
        marketId:       'none',
        bettingOpen:    false,
        secondsToClose: 0,
        poolSplit:      { yes: 50, no: 50 },
        totalPool:      0,
        currency:       this.currency,
      };
    }

    const now = Math.floor(Date.now() / 1000);
    const query = `{
      conditions(
        first: 1
        where: { status: Created, game_: { startsAt_gt: "${now}" } }
        orderBy: game__startsAt
        orderDirection: asc
      ) {
        conditionId
        status
        outcomes { outcomeId currentOdds }
        game { startsAt sport { name } league { name } }
        totalNetBets
      }
    }`;

    let condition: AzuroCondition | null = null;
    try {
      const res = await fetch(subgraphUrl, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ query }),
        signal:  AbortSignal.timeout(8000),
      });
      const json = await res.json() as { data?: { conditions: AzuroCondition[] } };
      condition = json.data?.conditions?.[0] ?? null;
    } catch (err) {
      console.warn('[Azuro] Subgraph query failed:', err);
    }

    if (!condition) {
      return {
        marketId:       'none',
        bettingOpen:    false,
        secondsToClose: 0,
        poolSplit:      { yes: 50, no: 50 },
        totalPool:      0,
        currency:       this.currency,
      };
    }

    const startsAt      = parseInt(condition.game.startsAt);
    const secondsToClose = Math.max(0, startsAt - now);
    const totalPool      = Number(condition.totalNetBets) / 1e18;

    // Azuro outcomes map to YES/NO directions — use first two outcomes
    const [outYes, outNo] = condition.outcomes;
    const oddsYes = outYes ? parseFloat(outYes.currentOdds) : 2;
    const oddsNo  = outNo  ? parseFloat(outNo.currentOdds)  : 2;
    // Implied probability = 1/odds; normalise to 100%
    const pYes = 1 / oddsYes;
    const pNo  = 1 / oddsNo;
    const sum  = pYes + pNo;

    return {
      marketId:       condition.conditionId,
      bettingOpen:    secondsToClose > 60,
      secondsToClose,
      poolSplit:      {
        yes: Math.round((pYes / sum) * 100),
        no:  Math.round((pNo  / sum) * 100),
      },
      totalPool,
      currency: this.currency,
    };
  }

  // ── Balance ───────────────────────────────────────────────────────────────

  async getBalance(): Promise<number> {
    if (IS_SIMULATION) return parseFloat(process.env.SIM_BALANCE_BNB ?? '1.0');
    // In live mode, query native balance via RPC
    // TODO: implement viem-based balance check using AZURO_RPC_URL
    return 0;
  }

  // ── Place bet ─────────────────────────────────────────────────────────────
  // Calls Azuro's LiquidityPool `bet()` function with the selected outcome.

  async placeBet(params: BetParams): Promise<BetResult> {
    if (IS_SIMULATION) {
      console.log(`[Azuro][SIM] Would bet ${params.direction} ${params.amount} ${this.currency} on Azuro`);
      return { placed: true, txHash: null, simulation: true };
    }

    const rpcUrl = process.env.AZURO_RPC_URL;
    if (!rpcUrl) {
      return { placed: false, simulation: false, reason: 'AZURO_RPC_URL not configured' };
    }

    // TODO: implement live bet via viem
    // Requires: conditionId (from getMarketData), outcomeId, minOdds, deadline
    // Contract: Azuro LiquidityPool or BetExpress depending on chain
    console.warn('[Azuro] Live mode betting not yet implemented');
    return { placed: false, simulation: false, reason: 'Live mode betting not implemented' };
  }

  // ── Monitor positions ─────────────────────────────────────────────────────
  // positionIds = Azuro bet token IDs (ERC-721 NFTs minted per bet).

  async monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]> {
    if (!positionIds.length) return [];

    const subgraphUrl = process.env.AZURO_SUBGRAPH_URL;
    if (!subgraphUrl) return [];

    const query = `{
      bets(where: { betId_in: [${positionIds.map(id => `"${id}"`).join(',')}] }) {
        betId
        status
        payout
        amount
      }
    }`;

    try {
      const res  = await fetch(subgraphUrl, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ query }),
        signal:  AbortSignal.timeout(8000),
      });
      const json = await res.json() as {
        data?: { bets: { betId: string; status: string; payout: string; amount: string }[] }
      };
      const bets = json.data?.bets ?? [];

      return bets
        .filter(b => b.status === 'Won' || b.status === 'Lost')
        .map(b => {
          const payout = Number(b.payout) / 1e18;
          const amount = Number(b.amount) / 1e18;
          return {
            positionId: b.betId,
            outcome:    b.status === 'Won' ? 'won' : 'lost',
            pnl:        b.status === 'Won' ? payout - amount : -amount,
            claimable:  b.status === 'Won',
          } as ResolvedPosition;
        });
    } catch (err) {
      console.warn('[Azuro] monitorPositions subgraph query failed:', err);
      return [];
    }
  }

  // ── Claim winnings ────────────────────────────────────────────────────────
  // Azuro bet NFTs are redeemed by calling withdrawPayout() on the LP contract.

  async claimWinnings(_positionIds: string[]): Promise<string | null> {
    if (IS_SIMULATION) return null;
    // TODO: implement viem-based LP.withdrawPayout() call
    console.warn('[Azuro] Live mode claim not yet implemented');
    return null;
  }
}
