// ============================================================================
// Market Scout — Platform Fetchers
//
// Each fetcher calls the upstream API and normalises the response into a
// common NormalizedMarket shape that Claude can reason over.
//
// Platforms:
//   polymarket  — Real money, USDC, Polygon
//   kalshi      — Real money, USD, US-regulated (off-chain)
//   azuro       — Real money, sports, Polygon/BNB/Gnosis
//   sxbet       — Real money, sports exchange, SX Network
//   limitless   — Real money, USDC, Base
//
// Add new platforms by implementing PlatformFetcher and registering below.
// ============================================================================

export interface NormalizedMarket {
  id: string;            // prefixed platform ID, e.g. 'poly-abc123'
  platform: string;
  title: string;
  description?: string;
  category: string;
  probability: number;   // current market price of the primary outcome (0–1)
  outcome?: string;      // specific outcome name for multi-outcome markets (e.g. 'TRUMP', 'Arsenal')
  volume_usd: number;
  liquidity_usd: number;
  closes_at: string | null;
  url?: string;
}

/**
 * Extracts the outcome label from a Kalshi ticker.
 * Format: SERIES-YYMONDD-OUTCOME (e.g. KXSTARMERMENTIONB-26APR02-TRUMP → 'TRUMP')
 * Returns null for binary markets or unrecognised formats.
 */
function extractKalshiOutcome(ticker: string): string | null {
  const parts = ticker.split('-');
  if (parts.length < 3) return null;
  const datePattern = /^\d{2}[A-Z]{3}\d{2}$/;
  for (let i = 1; i < parts.length; i++) {
    if (datePattern.test(parts[i])) {
      const outcome = parts.slice(i + 1).join('-');
      return outcome || null;
    }
  }
  return null;
}

type PlatformFetcher = (limit: number) => Promise<NormalizedMarket[]>;

// ---------------------------------------------------------------------------
// Polymarket — Real money, USDC, Polygon
// ---------------------------------------------------------------------------
async function fetchPolymarket(limit: number): Promise<NormalizedMarket[]> {
  const url =
    `https://gamma-api.polymarket.com/markets?active=true&closed=false` +
    `&limit=${limit}&order=volume24hr&ascending=false`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Polymarket ${res.status}`);

  const raw = (await res.json()) as Record<string, unknown>[];
  return raw
    .filter((m) => m.active && !m.closed && m.question)
    .map((m) => {
      const prices: string[] = JSON.parse((m.outcomePrices as string) || '["0.5","0.5"]');
      const prob = parseFloat(prices[0]) || 0.5;
      return {
        id:            `poly-${m.id}`,
        platform:      'polymarket',
        title:         String(m.question),
        description:   m.description ? String(m.description).slice(0, 300) : undefined,
        category:      (m as { events?: { category?: string }[] }).events?.[0]?.category ?? 'General',
        probability:   prob,
        volume_usd:    Number(m.volumeNum) || 0,
        liquidity_usd: Number(m.liquidityNum) || 0,
        closes_at:     m.endDate ? new Date(m.endDate as string).toISOString() : null,
        url:           m.slug ? `https://polymarket.com/event/${m.slug}` : undefined,
      };
    });
}

// ---------------------------------------------------------------------------
// Kalshi — Real money, USD, US-regulated
// API moved to api.elections.kalshi.com — no auth required for reads.
// Prices in cents (0–100) → divide by 100 for probability.
// ---------------------------------------------------------------------------
async function fetchKalshi(limit: number): Promise<NormalizedMarket[]> {
  // Filter to markets closing between 6h and 30 days from now — this excludes
  // same-day sports parlays (too short) and multi-year futures (too long).
  const now = Math.floor(Date.now() / 1000);
  const minCloseTs = now + 6    * 3600;
  const maxCloseTs = now + 30   * 24 * 3600;
  const res = await fetch(
    `https://api.elections.kalshi.com/trade-api/v2/markets?status=open&limit=${limit}&min_close_ts=${minCloseTs}&max_close_ts=${maxCloseTs}`,
    { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) }
  );
  if (!res.ok) throw new Error(`Kalshi ${res.status}`);

  const data = (await res.json()) as { markets?: Record<string, unknown>[] };
  return (data.markets ?? [])
    // Drop markets with no price (zero bid AND zero ask = not yet priced)
    .filter((m) => Number(m.yes_bid ?? 0) > 0 || Number(m.yes_ask ?? 0) > 0)
    .map((m) => {
      const bid  = Number(m.yes_bid  ?? 50);
      const ask  = Number(m.yes_ask  ?? 50);
      const prob = ((bid + ask) / 2) / 100;
      // Kalshi volume is in contracts; each contract settles at $1
      const volume = Number(m.volume_24h ?? m.volume ?? 0);
      const ticker  = String(m.ticker);
      const outcome = extractKalshiOutcome(ticker);
      return {
        id:            `kalshi-${ticker}`,
        platform:      'kalshi',
        title:         String(m.title ?? ticker),
        category:      'General',
        probability:   Math.max(0.01, Math.min(0.99, prob || 0.5)),
        outcome:       outcome ?? undefined,
        volume_usd:    volume,
        liquidity_usd: Number(m.open_interest ?? m.liquidity ?? 0),
        closes_at:     m.close_time ? new Date(m.close_time as string).toISOString() : null,
        url:           `https://kalshi.com/markets/${ticker.split('-')[0].toLowerCase()}`,
      };
    });
}

// ---------------------------------------------------------------------------
// Azuro — Real money, sports prediction, Polygon / BNB Chain / Gnosis
// Uses The Graph subgraph. Set AZURO_SUBGRAPH_URL to target a specific chain.
// Only processes 2-outcome conditions (binary: team A wins vs team B wins).
// ---------------------------------------------------------------------------

type AzuroCondition = {
  conditionId: string;
  outcomes: { outcomeId: string; currentOdds: string }[];
  game: {
    startsAt: string;
    sport: { name: string };
    league: { name: string };
    participants?: { name: string }[];
  };
  totalNetBets: string;
  turnover?: string;
};

async function fetchAzuro(limit: number): Promise<NormalizedMarket[]> {
  const subgraphUrl =
    process.env.AZURO_SUBGRAPH_URL ??
    'https://api.thegraph.com/subgraphs/name/azuro-protocol/azuro-api-polygon-v3';

  const now     = Math.floor(Date.now() / 1000);
  const maxTime = now + 7 * 24 * 3600; // 7 days ahead

  const query = `{
    conditions(
      first: ${limit}
      where: {
        status: Created
        game_: { startsAt_gt: "${now}", startsAt_lt: "${maxTime}" }
      }
      orderBy: turnover
      orderDirection: desc
    ) {
      conditionId
      outcomes { outcomeId currentOdds }
      game {
        startsAt
        sport { name }
        league { name }
        participants { name }
      }
      totalNetBets
      turnover
    }
  }`;

  const res = await fetch(subgraphUrl, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ query }),
    signal:  AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Azuro ${res.status}`);

  const json = (await res.json()) as { data?: { conditions: AzuroCondition[] } };
  const conditions = json.data?.conditions ?? [];

  return conditions
    .filter((c) => c.outcomes.length === 2) // binary markets only
    .map((c) => {
      const [o1, o2] = c.outcomes;
      const odds1    = parseFloat(o1.currentOdds || '2');
      const odds2    = parseFloat(o2.currentOdds || '2');
      const p1       = 1 / odds1;
      const p2       = 1 / odds2;
      const prob     = p1 / (p1 + p2); // normalised implied probability

      const startsAt     = parseInt(c.game.startsAt);
      const participants = (c.game.participants ?? []).map((p) => p.name).join(' vs ');
      const title        = participants || `${c.game.sport.name} match`;
      const volume       = (Number(c.totalNetBets) || 0) / 1e18;

      return {
        id:            `azuro-${c.conditionId}`,
        platform:      'azuro',
        title,
        category:      c.game.sport.name,
        probability:   Math.max(0.01, Math.min(0.99, prob)),
        volume_usd:    volume,
        liquidity_usd: volume,
        closes_at:     new Date(startsAt * 1000).toISOString(),
        url:           `https://azuro.org/`,
      };
    });
}

// ---------------------------------------------------------------------------
// SX Bet — Real money, sports exchange, SX Network (EVM)
// Public REST API, no auth required for reads.
// Only fetches moneyline markets (type 226 = outright winner).
// ---------------------------------------------------------------------------

type SXMarket = {
  marketHash: string;
  gameTime: number;
  teamOneName?: string;
  teamTwoName?: string;
  sportLabel?: string;
  leagueLabel?: string;
  type?: number;
  currentBestOdds?: Record<string, unknown>;
};

async function fetchSXBet(limit: number): Promise<NormalizedMarket[]> {
  const base = process.env.SXBET_API_URL ?? 'https://api.sx.bet';

  const res = await fetch(
    `${base}/markets/active`,
    {
      headers: { Accept: 'application/json' },
      signal:  AbortSignal.timeout(15_000),
    }
  );
  if (!res.ok) throw new Error(`SXBet ${res.status}`);

  const data = (await res.json()) as {
    status?: string;
    data?: { markets?: SXMarket[] };
  };

  const markets = (data.data?.markets ?? []).slice(0, limit);
  const now = Date.now();

  return markets
    .filter((m) => m.gameTime && m.gameTime * 1000 > now)
    .map((m) => {
      const teamOne = m.teamOneName ?? 'Team A';
      const teamTwo = m.teamTwoName ?? 'Team B';

      // SX Bet uses an order book — implied prob is not directly available.
      // Default to 0.5 (even odds); Claude will skip markets with no real edge.
      // TODO: fetch best bids from /orders endpoint for real probability.
      const probability = 0.5;

      return {
        id:            `sx-${m.marketHash}`,
        platform:      'sxbet',
        title:         `${teamOne} vs ${teamTwo}`,
        category:      m.sportLabel ?? 'Sports',
        probability,
        volume_usd:    0, // order book volume not in this endpoint
        liquidity_usd: 0,
        closes_at:     new Date(m.gameTime * 1000).toISOString(),
        url:           `https://sx.bet/`,
      };
    });
}

// ---------------------------------------------------------------------------
// Limitless — Real money, USDC, Base chain
// Set LIMITLESS_SUBGRAPH_URL to the deployed subgraph endpoint.
// Falls back gracefully if not configured.
// ---------------------------------------------------------------------------

type LimitlessMarket = {
  id: string;
  title?: string;
  description?: string;
  category?: string;
  outcomePrices?: string[];
  collateralAmount?: string;
  deadline?: string;
};

async function fetchLimitless(limit: number): Promise<NormalizedMarket[]> {
  const subgraphUrl = process.env.LIMITLESS_SUBGRAPH_URL;
  if (!subgraphUrl) {
    // Not yet configured — return empty, log once
    console.warn('[MarketScout] LIMITLESS_SUBGRAPH_URL not set — skipping Limitless');
    return [];
  }

  const query = `{
    markets(
      first: ${limit}
      where: { resolved: false }
      orderBy: collateralAmount
      orderDirection: desc
    ) {
      id
      title
      description
      category
      outcomePrices
      collateralAmount
      deadline
    }
  }`;

  const res = await fetch(subgraphUrl, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ query }),
    signal:  AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Limitless ${res.status}`);

  const json = (await res.json()) as { data?: { markets: LimitlessMarket[] } };
  const markets = json.data?.markets ?? [];

  return markets
    .filter((m) => m.title)
    .map((m) => {
      const prices   = m.outcomePrices ?? ['0.5', '0.5'];
      const prob     = parseFloat(prices[0]) || 0.5;
      const volume   = Number(m.collateralAmount ?? 0) / 1e6; // USDC 6 decimals

      return {
        id:            `limitless-${m.id}`,
        platform:      'limitless',
        title:         String(m.title),
        description:   m.description ? String(m.description).slice(0, 300) : undefined,
        category:      m.category ?? 'General',
        probability:   Math.max(0.01, Math.min(0.99, prob)),
        volume_usd:    volume,
        liquidity_usd: volume,
        closes_at:     m.deadline ? new Date(m.deadline).toISOString() : null,
        url:           `https://limitless.exchange/`,
      };
    });
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------
export const FETCHERS: Record<string, PlatformFetcher> = {
  polymarket: fetchPolymarket,
  kalshi:     fetchKalshi,
  azuro:      fetchAzuro,
  sxbet:      fetchSXBet,
  limitless:  fetchLimitless,
};

export const SUPPORTED_PLATFORMS = Object.keys(FETCHERS);

/**
 * Fetch open markets from one or more platforms in parallel.
 * Failed platforms are logged and skipped — one bad API won't block the rest.
 */
export async function fetchMarkets(
  platforms: string[] = SUPPORTED_PLATFORMS,
  limitPerPlatform = 30
): Promise<NormalizedMarket[]> {
  const activePlatforms = platforms.filter((p) => FETCHERS[p]);

  const results = await Promise.allSettled(
    activePlatforms.map((p) => FETCHERS[p](limitPerPlatform))
  );

  const markets: NormalizedMarket[] = [];
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status === 'fulfilled') {
      markets.push(...r.value);
    } else {
      console.warn(`[MarketScout] ${activePlatforms[i]} fetch failed:`, r.reason);
    }
  }
  return markets;
}
