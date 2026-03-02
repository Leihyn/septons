// ============================================================================
// Market Scout — Platform Fetchers
//
// Each fetcher calls the upstream API directly and normalises the response
// into a common NormalizedMarket shape that Claude can reason over.
//
// Add new platforms by implementing the PlatformFetcher interface and
// registering in FETCHERS at the bottom.
// ============================================================================

export interface NormalizedMarket {
  id: string;            // prefixed platform ID, e.g. 'poly-abc123'
  platform: string;
  title: string;
  description?: string;
  category: string;
  probability: number;   // YES/BULL implied probability (0–1)
  volume_usd: number;
  liquidity_usd: number;
  closes_at: string | null; // ISO timestamp, null if unknown
  url?: string;
}

type PlatformFetcher = (limit: number) => Promise<NormalizedMarket[]>;

// ---------------------------------------------------------------------------
// Polymarket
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
        id: `poly-${m.id}`,
        platform: 'polymarket',
        title: String(m.question),
        description: m.description ? String(m.description).slice(0, 300) : undefined,
        category: (m as { events?: { category?: string }[] }).events?.[0]?.category ?? 'General',
        probability: prob,
        volume_usd: Number(m.volumeNum) || 0,
        liquidity_usd: Number(m.liquidityNum) || 0,
        closes_at: m.endDate ? new Date(m.endDate as string).toISOString() : null,
        url: m.slug ? `https://polymarket.com/event/${m.slug}` : undefined,
      };
    });
}

// ---------------------------------------------------------------------------
// Manifold Markets (play money — useful for signal diversity, lower weight)
// ---------------------------------------------------------------------------
async function fetchManifold(limit: number): Promise<NormalizedMarket[]> {
  const res = await fetch(
    `https://api.manifold.markets/v0/markets?limit=${limit}&sort=last-updated`,
    {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    }
  );
  if (!res.ok) throw new Error(`Manifold ${res.status}`);

  const raw = (await res.json()) as Record<string, unknown>[];
  return raw
    .filter((m) => !m.isResolved && m.outcomeType === 'BINARY')
    .slice(0, limit)
    .map((m) => {
      const prob = Number(m.probability) || 0.5;
      return {
        id: `mf-${m.id}`,
        platform: 'manifold',
        title: String(m.question),
        category: 'General',
        probability: prob,
        // Manifold volume is in Mana (play money) — we store as-is, Claude weights accordingly
        volume_usd: Number(m.volume) || 0,
        liquidity_usd: Number(m.totalLiquidity) || 0,
        closes_at: m.closeTime ? new Date(m.closeTime as number).toISOString() : null,
        url: String(m.url || ''),
      };
    });
}

// ---------------------------------------------------------------------------
// Metaculus (forecasting — community predictions, no real money)
// ---------------------------------------------------------------------------
async function fetchMetaculus(limit: number): Promise<NormalizedMarket[]> {
  const res = await fetch(
    `https://www.metaculus.com/api2/questions/?limit=${limit}&status=open&type=forecast&order_by=-activity`,
    {
      headers: { Accept: 'application/json', 'User-Agent': 'Septons/1.0' },
      signal: AbortSignal.timeout(15_000),
    }
  );
  if (!res.ok) throw new Error(`Metaculus ${res.status}`);

  const data = (await res.json()) as { results?: Record<string, unknown>[] };
  return (data.results ?? [])
    .filter((q) => (q.question as { type?: string })?.type === 'binary' && !q.resolved)
    .slice(0, limit)
    .map((q) => {
      const agg = (q.question as { aggregations?: { recency_weighted?: { latest?: { centers?: number[] } } } })
        ?.aggregations?.recency_weighted?.latest;
      const prob = agg?.centers?.[0] ?? 0.5;
      return {
        id: `meta-${q.id}`,
        platform: 'metaculus',
        title: String(q.title || ''),
        description: q.description ? String(q.description).slice(0, 300) : undefined,
        category: 'Forecasting',
        probability: prob,
        volume_usd: 0, // Metaculus has no real-money volume
        liquidity_usd: 0,
        closes_at: q.scheduled_close_time
          ? new Date(q.scheduled_close_time as string).toISOString()
          : null,
        url: `https://www.metaculus.com/questions/${q.id}`,
      };
    });
}

// ---------------------------------------------------------------------------
// Registry — add new platforms here
// ---------------------------------------------------------------------------
export const FETCHERS: Record<string, PlatformFetcher> = {
  polymarket: fetchPolymarket,
  manifold: fetchManifold,
  metaculus: fetchMetaculus,
};

export const SUPPORTED_PLATFORMS = Object.keys(FETCHERS);

/**
 * Fetch open markets from one or more platforms.
 * Failed platforms are logged and skipped — one bad API won't block the rest.
 */
export async function fetchMarkets(
  platforms: string[] = SUPPORTED_PLATFORMS,
  limitPerPlatform = 30
): Promise<NormalizedMarket[]> {
  const results = await Promise.allSettled(
    platforms
      .filter((p) => FETCHERS[p])
      .map((p) => FETCHERS[p](limitPerPlatform))
  );

  const markets: NormalizedMarket[] = [];
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status === 'fulfilled') {
      markets.push(...r.value);
    } else {
      console.warn(`[MarketScout] ${platforms[i]} fetch failed:`, r.reason);
    }
  }
  return markets;
}
