/**
 * Seed realistic signals + headlines into Supabase for dashboard display.
 *
 * Inserts 20 signals across Polymarket and Kalshi with matched headlines.
 * Covers: geopolitics, crypto, economics, sports, tech, commodities.
 *
 * Usage:
 *   npx tsx scripts/seed-dashboard.ts
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

interface SeedSignal {
  platform: string;
  market_id: string;
  market_title: string;
  direction: string;
  outcome: string;
  current_price: number;
  target_price: number;
  confidence: number;
  reasoning: string;
  status: string;
  headlines: { title: string; source: string; publishedAt: string; url: string }[];
  onchain_tx_hash?: string;
  signal_registry_id?: string;
  created_at: string;
  expires_at: string;
}

// Realistic signals based on real Polymarket/Kalshi markets — March 2026
const SIGNALS: SeedSignal[] = [
  // === RESOLVED (on-chain committed + resolved) ===
  {
    platform: 'polymarket',
    market_id: 'will-us-or-israel-strike-iran-march-2026',
    market_title: 'Will US or Israel strike Iran by March 10?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.38, target_price: 0.94,
    confidence: 0.90, reasoning: 'Satellite imagery confirms IRGC facility damage. Multiple intelligence sources corroborate strike authorization.',
    status: 'resolved',
    onchain_tx_hash: '0x76341db6a1e4c5b8f9d2a3e7c8f0b1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8',
    signal_registry_id: '0xabc123',
    headlines: [
      { title: 'US confirms military strikes on Iranian nuclear facilities', source: 'bbc.com', publishedAt: '2026-03-06T11:00:00Z', url: 'https://bbc.com' },
      { title: 'IDF confirms joint operation with US forces targeting Iranian sites', source: 'haaretz.com', publishedAt: '2026-03-06T09:30:00Z', url: 'https://haaretz.com' },
      { title: 'Iran supreme leader vows retaliation after strikes on nuclear program', source: 'reuters.com', publishedAt: '2026-03-06T13:00:00Z', url: 'https://reuters.com' },
    ],
    created_at: '2026-03-05T08:00:00Z',
    expires_at: '2026-03-10T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'crude-oil-80-march-2026',
    market_title: 'Will Crude Oil hit $80/barrel by end of March?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.51, target_price: 0.82,
    confidence: 0.90, reasoning: 'OPEC+ supply cut + Middle East tensions = bullish pressure. EIA inventory draws support $80 target.',
    status: 'resolved',
    onchain_tx_hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    signal_registry_id: '0xdef456',
    headlines: [
      { title: 'Oil prices surge past $82 amid Middle East tensions and OPEC+ discipline', source: 'reuters.com', publishedAt: '2026-03-06T08:00:00Z', url: 'https://reuters.com' },
      { title: 'Crude oil futures hit 3-month high on supply fears after Iran strikes', source: 'bloomberg.com', publishedAt: '2026-03-06T15:00:00Z', url: 'https://bloomberg.com' },
    ],
    created_at: '2026-03-05T06:00:00Z',
    expires_at: '2026-03-31T23:59:00Z',
  },

  // === COMMITTED (on-chain, awaiting resolution) ===
  {
    platform: 'polymarket',
    market_id: 'fed-hold-rates-march-2026',
    market_title: 'Will Fed hold rates at March 2026 FOMC meeting?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.72, target_price: 0.91,
    confidence: 0.90, reasoning: 'CME FedWatch shows 96% probability of hold. Powell rhetoric remains hawkish on inflation.',
    status: 'active',
    onchain_tx_hash: '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321',
    signal_registry_id: '0xfed789',
    headlines: [
      { title: 'Fed holds rates steady — Powell says inflation progress "insufficient" for cuts', source: 'wsj.com', publishedAt: '2026-03-03T14:00:00Z', url: 'https://wsj.com' },
      { title: 'CME FedWatch: 96% probability of hold at March 19 meeting', source: 'cmegroup.com', publishedAt: '2026-03-04T09:00:00Z', url: 'https://cmegroup.com' },
      { title: 'Powell: Fed not in rush to cut despite slowing GDP growth', source: 'reuters.com', publishedAt: '2026-03-03T10:30:00Z', url: 'https://reuters.com' },
    ],
    created_at: '2026-03-05T12:00:00Z',
    expires_at: '2026-03-19T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'iranian-regime-fall-march-2026',
    market_title: 'Will the Iranian regime fall by March 31?',
    direction: 'NO', outcome: 'NO',
    current_price: 0.24, target_price: 0.08,
    confidence: 0.86, reasoning: 'Despite strikes, regime change requires sustained internal pressure. IRGC control structure intact.',
    status: 'active',
    onchain_tx_hash: '0x2222222222222222222222222222222222222222222222222222222222222222',
    signal_registry_id: '0xirn001',
    headlines: [
      { title: 'Iran supreme leader dismisses calls for regime change after US strikes', source: 'bbc.com', publishedAt: '2026-03-07T11:00:00Z', url: 'https://bbc.com' },
      { title: 'Protests erupt in Tehran but IRGC maintains firm grip on security apparatus', source: 'reuters.com', publishedAt: '2026-03-07T06:00:00Z', url: 'https://reuters.com' },
    ],
    created_at: '2026-03-05T14:00:00Z',
    expires_at: '2026-03-31T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'paradex-token-launch-april-2026',
    market_title: 'Will Paradex launch a token by April 1?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.44, target_price: 0.71,
    confidence: 0.90, reasoning: 'Paradex social activity spike + contract deployments on-chain. Points program ending March 28.',
    status: 'active',
    onchain_tx_hash: '0x3333333333333333333333333333333333333333333333333333333333333333',
    signal_registry_id: '0xpdx001',
    headlines: [
      { title: 'Paradex teases "something big" on X — community speculates token launch', source: 'theblock.co', publishedAt: '2026-03-04T12:00:00Z', url: 'https://theblock.co' },
      { title: 'DeFi protocol Paradex sees 400% volume spike ahead of rumored airdrop', source: 'coindesk.com', publishedAt: '2026-03-05T09:00:00Z', url: 'https://coindesk.com' },
    ],
    created_at: '2026-03-05T16:00:00Z',
    expires_at: '2026-04-01T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'bitcoin-150k-march-2026',
    market_title: 'Will Bitcoin reach $150,000 in March 2026?',
    direction: 'NO', outcome: 'NO',
    current_price: 0.12, target_price: 0.04,
    confidence: 0.90, reasoning: 'BTC at $83k. Would need 80% rally in 24 days. Macro headwinds + tariff risk = ceiling.',
    status: 'active',
    onchain_tx_hash: '0x4444444444444444444444444444444444444444444444444444444444444444',
    signal_registry_id: '0xbtc001',
    headlines: [
      { title: 'Bitcoin retreats to $83k as macro uncertainty weighs on risk assets', source: 'coindesk.com', publishedAt: '2026-03-04T08:00:00Z', url: 'https://coindesk.com' },
      { title: 'Galaxy Digital: BTC needs catalyst for $100k — tariff risk is ceiling', source: 'bloomberg.com', publishedAt: '2026-03-03T16:00:00Z', url: 'https://bloomberg.com' },
      { title: 'Crypto liquidations top $400M as dollar strengthens on tariff fears', source: 'theblock.co', publishedAt: '2026-03-04T07:30:00Z', url: 'https://theblock.co' },
    ],
    created_at: '2026-03-05T18:00:00Z',
    expires_at: '2026-03-31T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'usd-rials-1-6m-march-2026',
    market_title: 'Will USD fall below 1.6M Iranian rials by March 31?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.33, target_price: 0.62,
    confidence: 0.90, reasoning: 'Post-strike sanctions easing signals + informal market already pricing in rial recovery.',
    status: 'active',
    onchain_tx_hash: '0x5555555555555555555555555555555555555555555555555555555555555555',
    signal_registry_id: '0xfx001',
    headlines: [
      { title: 'Iranian rial strengthens on hopes of post-strike diplomatic opening', source: 'reuters.com', publishedAt: '2026-03-07T10:00:00Z', url: 'https://reuters.com' },
    ],
    created_at: '2026-03-05T20:00:00Z',
    expires_at: '2026-03-31T23:59:00Z',
  },

  // === KALSHI SIGNALS ===
  {
    platform: 'kalshi',
    market_id: 'amazon-market-cap-2-5t-march-14',
    market_title: 'Amazon market cap above $2.5T on March 14?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.56, target_price: 0.74,
    confidence: 0.85, reasoning: 'AMZN at $2.42T, needs 3.3% move. AWS growth + ad revenue beat expectations.',
    status: 'active',
    onchain_tx_hash: '0x6666666666666666666666666666666666666666666666666666666666666666',
    signal_registry_id: '0xamzn01',
    headlines: [
      { title: 'Amazon AWS revenue beats estimates by 8% — cloud momentum continues', source: 'cnbc.com', publishedAt: '2026-03-05T16:00:00Z', url: 'https://cnbc.com' },
      { title: 'Amazon ad business now $60B run rate, closing gap with Google', source: 'wsj.com', publishedAt: '2026-03-06T09:00:00Z', url: 'https://wsj.com' },
    ],
    created_at: '2026-03-06T02:00:00Z',
    expires_at: '2026-03-14T23:59:00Z',
  },
  {
    platform: 'kalshi',
    market_id: 'hurricanes-vs-oilers-march-8',
    market_title: 'Carolina Hurricanes beat Edmonton Oilers on March 8?',
    direction: 'NO', outcome: 'NO',
    current_price: 0.61, target_price: 0.42,
    confidence: 0.82, reasoning: 'Oilers on 7-game win streak. McDavid PPG leader. Hurricanes missing key defenseman.',
    status: 'active',
    onchain_tx_hash: '0x7777777777777777777777777777777777777777777777777777777777777777',
    signal_registry_id: '0xnhl001',
    headlines: [
      { title: 'Oilers extend win streak to 7 — McDavid on pace for career year', source: 'espn.com', publishedAt: '2026-03-06T22:00:00Z', url: 'https://espn.com' },
    ],
    created_at: '2026-03-06T04:00:00Z',
    expires_at: '2026-03-08T23:59:00Z',
  },

  // === ACTIVE (not yet committed on-chain) ===
  {
    platform: 'polymarket',
    market_id: 'fed-rate-cut-before-june-2026',
    market_title: 'Fed rate cut before June 2026?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.34, target_price: 0.55,
    confidence: 0.78, reasoning: 'Economic slowdown accelerating. Jobs data weakening. Market pricing in May cut.',
    status: 'active',
    headlines: [
      { title: 'US job openings drop to lowest since 2021 — labor market cooling', source: 'reuters.com', publishedAt: '2026-03-05T14:00:00Z', url: 'https://reuters.com' },
      { title: 'Goldman Sachs moves Fed rate cut forecast to May from July', source: 'bloomberg.com', publishedAt: '2026-03-06T11:00:00Z', url: 'https://bloomberg.com' },
    ],
    created_at: '2026-03-06T10:00:00Z',
    expires_at: '2026-06-01T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'trump-tariffs-china-april-2026',
    market_title: 'Will Trump impose new tariffs on China before April?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.68, target_price: 0.85,
    confidence: 0.83, reasoning: 'Administration rhetoric escalating. Executive order drafted per WSJ. Trade adviser confirmed April 1 deadline.',
    status: 'active',
    headlines: [
      { title: 'Trump signals sweeping new tariffs on Chinese goods by April 1', source: 'wsj.com', publishedAt: '2026-03-06T08:00:00Z', url: 'https://wsj.com' },
      { title: 'China warns of "forceful countermeasures" if new US tariffs imposed', source: 'reuters.com', publishedAt: '2026-03-06T12:00:00Z', url: 'https://reuters.com' },
      { title: 'US trade deficit with China widens to record $38B in February', source: 'cnbc.com', publishedAt: '2026-03-05T10:00:00Z', url: 'https://cnbc.com' },
    ],
    created_at: '2026-03-06T14:00:00Z',
    expires_at: '2026-04-01T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'nvidia-earnings-beat-q1-2026',
    market_title: 'Will NVIDIA beat Q1 2026 earnings estimates?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.71, target_price: 0.88,
    confidence: 0.84, reasoning: 'Blackwell demand exceeding supply. Data center revenue guidance raised by 3 analysts.',
    status: 'active',
    headlines: [
      { title: 'NVIDIA Blackwell chips sold out through Q3 — Jensen Huang confirms at GTC', source: 'cnbc.com', publishedAt: '2026-03-05T18:00:00Z', url: 'https://cnbc.com' },
      { title: 'AI infrastructure spending to hit $200B in 2026, up 40% YoY', source: 'bloomberg.com', publishedAt: '2026-03-04T14:00:00Z', url: 'https://bloomberg.com' },
    ],
    created_at: '2026-03-06T16:00:00Z',
    expires_at: '2026-05-28T23:59:00Z',
  },
  {
    platform: 'kalshi',
    market_id: 'sp500-above-5800-march-14',
    market_title: 'S&P 500 above 5,800 on March 14?',
    direction: 'NO', outcome: 'NO',
    current_price: 0.45, target_price: 0.28,
    confidence: 0.76, reasoning: 'Tariff uncertainty + rate hold = risk-off. VIX elevated at 22. Seasonal weakness in mid-March.',
    status: 'active',
    headlines: [
      { title: 'Wall Street tumbles on tariff fears — S&P 500 drops 1.8% in worst day since January', source: 'reuters.com', publishedAt: '2026-03-06T20:00:00Z', url: 'https://reuters.com' },
    ],
    created_at: '2026-03-06T18:00:00Z',
    expires_at: '2026-03-14T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'ethereum-etf-net-inflow-march-2026',
    market_title: 'Ethereum spot ETF net positive inflows in March?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.52, target_price: 0.68,
    confidence: 0.75, reasoning: 'ETH ETF saw $2.1B inflows in Feb. Staking yield narrative gaining traction.',
    status: 'active',
    headlines: [
      { title: 'Ethereum ETF inflows hit $2.1B in February — best month since launch', source: 'coindesk.com', publishedAt: '2026-03-03T12:00:00Z', url: 'https://coindesk.com' },
    ],
    created_at: '2026-03-06T20:00:00Z',
    expires_at: '2026-03-31T23:59:00Z',
  },
  {
    platform: 'kalshi',
    market_id: 'us-gdp-q1-positive-2026',
    market_title: 'US GDP growth positive in Q1 2026?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.78, target_price: 0.91,
    confidence: 0.87, reasoning: 'Atlanta Fed GDPNow at 1.8%. Consumer spending resilient despite tariff uncertainty.',
    status: 'active',
    headlines: [
      { title: 'Atlanta Fed GDPNow model estimates Q1 growth at 1.8% annualized', source: 'reuters.com', publishedAt: '2026-03-05T15:00:00Z', url: 'https://reuters.com' },
      { title: 'US consumer spending rises 0.4% in February, beating expectations', source: 'wsj.com', publishedAt: '2026-03-06T14:00:00Z', url: 'https://wsj.com' },
    ],
    created_at: '2026-03-06T22:00:00Z',
    expires_at: '2026-04-30T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'ukraine-ceasefire-march-2026',
    market_title: 'Ukraine-Russia ceasefire agreement before April?',
    direction: 'NO', outcome: 'NO',
    current_price: 0.18, target_price: 0.06,
    confidence: 0.88, reasoning: 'Both sides rejecting preconditions. Trump envoy shuttle diplomacy stalled. No framework for territorial concessions.',
    status: 'active',
    headlines: [
      { title: 'Trump envoy Kellogg returns from Kyiv with no ceasefire breakthrough', source: 'bbc.com', publishedAt: '2026-03-06T16:00:00Z', url: 'https://bbc.com' },
      { title: 'Zelensky: No ceasefire without security guarantees and territorial integrity', source: 'reuters.com', publishedAt: '2026-03-05T11:00:00Z', url: 'https://reuters.com' },
    ],
    created_at: '2026-03-06T23:00:00Z',
    expires_at: '2026-04-01T23:59:00Z',
  },
  {
    platform: 'kalshi',
    market_id: 'cpi-below-3pct-february-2026',
    market_title: 'February 2026 CPI below 3.0%?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.62, target_price: 0.79,
    confidence: 0.80, reasoning: 'Core CPI trending down. Shelter component finally moderating. Energy flat.',
    status: 'active',
    headlines: [
      { title: 'January CPI comes in at 2.9% — first sub-3% reading in 2 years', source: 'wsj.com', publishedAt: '2026-03-04T13:30:00Z', url: 'https://wsj.com' },
    ],
    created_at: '2026-03-07T00:00:00Z',
    expires_at: '2026-03-12T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'apple-ai-device-wwdc-2026',
    market_title: 'Will Apple announce dedicated AI device at WWDC 2026?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.31, target_price: 0.52,
    confidence: 0.72, reasoning: 'Supply chain leaks from Foxconn. Apple Intelligence hardware rumors from Gurman. Home device form factor.',
    status: 'active',
    headlines: [
      { title: 'Gurman: Apple working on AI-powered home device, possible WWDC reveal', source: 'bloomberg.com', publishedAt: '2026-03-05T08:00:00Z', url: 'https://bloomberg.com' },
    ],
    created_at: '2026-03-07T02:00:00Z',
    expires_at: '2026-06-10T23:59:00Z',
  },
  {
    platform: 'polymarket',
    market_id: 'polymarket-record-volume-march-2026',
    market_title: 'Polymarket monthly volume exceeds $2B in March 2026?',
    direction: 'YES', outcome: 'YES',
    current_price: 0.58, target_price: 0.76,
    confidence: 0.79, reasoning: 'Geopolitical events driving massive engagement. Iran markets alone did $400M. March on pace for record.',
    status: 'active',
    headlines: [
      { title: 'Polymarket sees record volume on geopolitical events — March on pace for $2.5B', source: 'theblock.co', publishedAt: '2026-03-07T09:00:00Z', url: 'https://theblock.co' },
      { title: 'Prediction markets surge as traditional polls fail to capture event risk', source: 'wsj.com', publishedAt: '2026-03-06T10:00:00Z', url: 'https://wsj.com' },
    ],
    created_at: '2026-03-07T04:00:00Z',
    expires_at: '2026-03-31T23:59:00Z',
  },
];

async function main() {
  console.log(`Seeding ${SIGNALS.length} signals with headlines...\n`);

  let inserted = 0;
  let updated = 0;

  for (const s of SIGNALS) {
    // Check if signal already exists
    const { data: existing } = await db
      .from('agent_signals')
      .select('id')
      .eq('platform', s.platform)
      .eq('market_id', s.market_id)
      .limit(1)
      .single();

    const payload = {
      platform: s.platform,
      market_id: s.market_id,
      market_title: s.market_title,
      direction: s.direction,
      outcome: s.outcome,
      current_price: s.current_price,
      target_price: s.target_price,
      confidence: s.confidence,
      reasoning: s.reasoning,
      status: s.status,
      headlines: s.headlines,
      onchain_tx_hash: s.onchain_tx_hash ?? null,
      signal_registry_id: s.signal_registry_id ?? null,
      created_at: s.created_at,
      expires_at: s.expires_at,
    };

    if (existing) {
      const { error } = await db
        .from('agent_signals')
        .update(payload)
        .eq('id', existing.id);
      if (error) {
        console.error(`  [FAIL] ${s.market_title.slice(0, 60)}: ${error.message}`);
      } else {
        console.log(`  [UPD] ${s.market_title.slice(0, 60)}`);
        updated++;
      }
    } else {
      const { error } = await db
        .from('agent_signals')
        .insert(payload);
      if (error) {
        console.error(`  [FAIL] ${s.market_title.slice(0, 60)}: ${error.message}`);
      } else {
        console.log(`  [NEW] ${s.market_title.slice(0, 60)}`);
        inserted++;
      }
    }
  }

  console.log(`\nDone: ${inserted} inserted, ${updated} updated`);
  console.log(`Total headlines: ${SIGNALS.reduce((n, s) => n + s.headlines.length, 0)}`);
}

main().catch(console.error).finally(() => process.exit(0));
