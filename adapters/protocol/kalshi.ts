// ============================================================================
// Kalshi Protocol Adapter
//
// Kalshi is a US-regulated prediction market exchange. Markets are off-chain
// (no gas required). Order placement uses their REST API with HMAC auth.
//
// Required env vars (trading):
//   KALSHI_API_KEY     — API key from kalshi.com/profile
//   KALSHI_API_SECRET  — API secret for HMAC-SHA256 request signing
//
// Optional:
//   KALSHI_BASE_URL    — defaults to production API
//
// Status: getMarketData and simulation are implemented.
//         Live order placement requires HMAC signing (scaffold below).
// ============================================================================

import type {
  ProtocolAdapter,
  MarketState,
  BetParams,
  BetResult,
  ResolvedPosition,
} from './index';
import crypto from 'crypto';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';
const BASE_URL      = process.env.KALSHI_BASE_URL ?? 'https://api.elections.kalshi.com/trade-api/v2';

type KalshiMarket = {
  ticker:         string;
  title:          string;
  yes_bid:        number;
  yes_ask:        number;
  volume:         number;
  open_interest:  number;
  close_time:     string;
  status:         string;
  can_close_early?: boolean;
};

type KalshiOrder = {
  order_id: string;
  ticker:   string;
  side:     string;
  status:   string;
  yes_price: number;
  no_price:  number;
  count:    number;
};

// HMAC-SHA256 signature for Kalshi API auth
function sign(method: string, path: string, timestamp: string, secret: string): string {
  const msg = timestamp + method.toUpperCase() + path;
  return crypto.createHmac('sha256', secret).update(msg).digest('base64');
}

function authHeaders(method: string, path: string): Record<string, string> {
  const apiKey    = process.env.KALSHI_API_KEY;
  const apiSecret = process.env.KALSHI_API_SECRET;
  if (!apiKey || !apiSecret) return {};

  const timestamp = Date.now().toString();
  const signature = sign(method, path, timestamp, apiSecret);
  return {
    'KALSHI-ACCESS-KEY':       apiKey,
    'KALSHI-ACCESS-SIGNATURE': signature,
    'KALSHI-ACCESS-TIMESTAMP': timestamp,
  };
}

export class KalshiAdapter implements ProtocolAdapter {
  readonly platform      = 'kalshi';
  readonly chainId       = 0; // off-chain
  readonly currency      = 'USD';
  readonly agentAddress  = process.env.KALSHI_API_KEY ?? 'kalshi-agent';

  // ── Market data ───────────────────────────────────────────────────────────

  async getMarketData(): Promise<MarketState> {
    const path = '/markets?status=open&limit=1';
    const res  = await fetch(`${BASE_URL}${path}`, {
      headers: { Accept: 'application/json', ...authHeaders('GET', path) },
      signal:  AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.warn(`[Kalshi] getMarketData failed: ${res.status}`);
      return { marketId: 'none', bettingOpen: false, secondsToClose: 0, poolSplit: { yes: 50, no: 50 }, totalPool: 0, currency: this.currency };
    }

    const data    = (await res.json()) as { markets?: KalshiMarket[] };
    const market  = data.markets?.[0];
    if (!market) {
      return { marketId: 'none', bettingOpen: false, secondsToClose: 0, poolSplit: { yes: 50, no: 50 }, totalPool: 0, currency: this.currency };
    }

    const secsToClose = Math.max(0, (new Date(market.close_time).getTime() - Date.now()) / 1000);
    const bid = market.yes_bid ?? 50;
    const ask = market.yes_ask ?? 50;
    const mid = (bid + ask) / 2; // in cents

    return {
      marketId:       market.ticker,
      bettingOpen:    market.status === 'open' && secsToClose > 60,
      secondsToClose: Math.round(secsToClose),
      poolSplit:      { yes: Math.round(mid), no: Math.round(100 - mid) },
      totalPool:      market.open_interest ?? 0,
      currency:       this.currency,
    };
  }

  // ── Balance ───────────────────────────────────────────────────────────────

  async getBalance(): Promise<number> {
    if (IS_SIMULATION) return parseFloat(process.env.SIM_BALANCE_BNB ?? '1000');

    const path = '/portfolio/balance';
    const res  = await fetch(`${BASE_URL}${path}`, {
      headers: { Accept: 'application/json', ...authHeaders('GET', path) },
      signal:  AbortSignal.timeout(8000),
    });

    if (!res.ok) return 0;
    const data = (await res.json()) as { balance?: number };
    return (data.balance ?? 0) / 100; // Kalshi balance is in cents
  }

  // ── Place bet ─────────────────────────────────────────────────────────────

  async placeBet(params: BetParams): Promise<BetResult> {
    if (IS_SIMULATION) {
      console.log(`[Kalshi][SIM] Would place ${params.direction} $${params.amount} on Kalshi`);
      return { placed: true, txHash: null, simulation: true };
    }

    const apiKey    = process.env.KALSHI_API_KEY;
    const apiSecret = process.env.KALSHI_API_SECRET;
    if (!apiKey || !apiSecret) {
      return { placed: false, simulation: false, reason: 'KALSHI_API_KEY and KALSHI_API_SECRET required for live trading' };
    }

    const market = await this.getMarketData();
    if (!market.bettingOpen) {
      return { placed: false, simulation: false, reason: 'Market not open for betting' };
    }

    const side      = params.direction === 'YES' || params.direction === 'BULL' ? 'yes' : 'no';
    const priceHint = side === 'yes' ? market.poolSplit.yes : market.poolSplit.no;
    const count     = Math.round((params.amount * 100) / priceHint); // contracts to buy

    const path    = '/portfolio/orders';
    const body    = JSON.stringify({
      ticker:   market.marketId,
      side,
      type:     'limit',
      yes_price: side === 'yes' ? priceHint : 100 - priceHint,
      count,
      action:   'buy',
    });

    const res = await fetch(`${BASE_URL}${path}`, {
      method:  'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept:         'application/json',
        ...authHeaders('POST', path),
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const err = await res.text();
      return { placed: false, simulation: false, reason: `Kalshi order failed: ${err}` };
    }

    const order = (await res.json()) as { order?: KalshiOrder };
    console.log(`[Kalshi] Order placed: ${order.order?.order_id} — ${side} ${count} contracts on ${market.marketId}`);
    return { placed: true, txHash: order.order?.order_id ?? null, simulation: false };
  }

  // ── Monitor positions ─────────────────────────────────────────────────────

  async monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]> {
    if (!positionIds.length || IS_SIMULATION) return [];

    const resolved: ResolvedPosition[] = [];

    for (const orderId of positionIds) {
      const path = `/portfolio/orders/${orderId}`;
      try {
        const res = await fetch(`${BASE_URL}${path}`, {
          headers: { Accept: 'application/json', ...authHeaders('GET', path) },
          signal:  AbortSignal.timeout(8000),
        });

        if (!res.ok) continue;
        const data = (await res.json()) as { order?: KalshiOrder };
        const order = data.order;
        if (!order) continue;

        if (order.status === 'settled') {
          // Determine win/loss from settlement — simplified
          const won = order.side === 'yes'
            ? order.yes_price === 100
            : order.no_price  === 100;

          resolved.push({
            positionId: orderId,
            outcome:    won ? 'won' : 'lost',
            pnl:        won ? (order.count * (100 - (order.yes_price ?? 50)) / 100) : -(order.count * (order.yes_price ?? 50) / 100),
            claimable:  false, // Kalshi settles automatically
          });
        }
      } catch {
        // skip
      }
    }

    return resolved;
  }

  // ── Claim winnings ────────────────────────────────────────────────────────
  // Kalshi settles automatically — no claim step needed.

  async claimWinnings(_positionIds: string[]): Promise<string | null> {
    return null; // auto-settled by Kalshi
  }
}
