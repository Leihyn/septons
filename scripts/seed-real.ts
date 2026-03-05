/**
 * Real Kalshi signal seeding — Phase 2 of BUILD_PLAN.md.
 *
 * Finds same-day Kalshi markets, commits signals to SignalRegistry,
 * and inserts them into the Supabase agent_signals table.
 *
 * Start this as soon as contracts are deployed — resolution is time-gated.
 * Markets closing today will resolve in hours; use resolve-real.ts after close.
 *
 * Usage:
 *   source .env.testnet && BACKEND_PRIVATE_KEY=0x... KALSHI_API_KEY=... npx tsx scripts/seed-real.ts
 *
 * Note: Kalshi API requires an account. Free to create. No US-only restriction for API access.
 */

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { createClient } from '@supabase/supabase-js';

const SIGNAL_REGISTRY_ADDRESS = process.env.SIGNAL_REGISTRY_ADDRESS as `0x${string}`;
const TENDERLY_RPC_URL         = process.env.TENDERLY_RPC_URL!;
const KALSHI_API_KEY           = process.env.KALSHI_API_KEY;

const REGISTRY_ABI = parseAbi([
  'function commitSignal(bytes32 signalId, string platform, string marketId, string direction, uint256 confidence, uint256 closeTime, bytes32 reasoningHash) external',
]);

// ─── Fetch same-day Kalshi markets ────────────────────────────────────────

interface KalshiMarket {
  ticker: string;
  title: string;
  close_time: string; // ISO 8601
  status: string;
  yes_bid: number;
  yes_ask: number;
}

async function fetchKalshiMarkets(): Promise<KalshiMarket[]> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (KALSHI_API_KEY) {
    headers['Authorization'] = `Bearer ${KALSHI_API_KEY}`;
  }

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 2);

  // Kalshi v2 API — fetch active markets closing soon
  const url = 'https://trading-api.kalshi.com/trade-api/v2/markets?' +
    `status=open&` +
    `min_close_ts=${Math.floor(today.getTime() / 1000)}&` +
    `max_close_ts=${Math.floor(tomorrow.getTime() / 1000)}&` +
    `limit=20`;

  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Kalshi API error: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  return (data.markets ?? []).filter((m: KalshiMarket) => m.status === 'open');
}

// ─── Simple signal generation (rule-based for seeding, not Claude) ─────────

function generateSignal(market: KalshiMarket): {
  direction: 'YES' | 'NO';
  confidence: number; // basis points
  reasoning: string;
} {
  const yesBid = market.yes_bid ?? 50;
  const yesAsk = market.yes_ask ?? 50;
  const midpoint = (yesBid + yesAsk) / 2;

  // Simple: if market prices YES > 65%, signal YES; if < 35%, signal NO
  // Otherwise skip (not enough edge)
  if (midpoint >= 65) {
    const confidence = Math.round(5500 + (midpoint - 65) * 100); // 5500-9000 bps
    return {
      direction: 'YES',
      confidence: Math.min(confidence, 9000),
      reasoning: `Kalshi market pricing YES at ${midpoint.toFixed(0)}¢ — strong market consensus for YES outcome.`,
    };
  } else if (midpoint <= 35) {
    const confidence = Math.round(5500 + (35 - midpoint) * 100);
    return {
      direction: 'NO',
      confidence: Math.min(confidence, 9000),
      reasoning: `Kalshi market pricing YES at ${midpoint.toFixed(0)}¢ — strong market consensus for NO outcome.`,
    };
  } else {
    // Not enough edge — skip
    return { direction: 'YES', confidence: 0, reasoning: '' };
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────

async function main() {
  if (!SIGNAL_REGISTRY_ADDRESS) throw new Error('SIGNAL_REGISTRY_ADDRESS not set — run deploy.ts first');

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const account = privateKeyToAccount(process.env.BACKEND_PRIVATE_KEY as `0x${string}`);
  const walletClient = createWalletClient({ account, transport: http(TENDERLY_RPC_URL) });
  const publicClient = createPublicClient({ transport: http(TENDERLY_RPC_URL) });

  console.log('Fetching same-day Kalshi markets...');
  let markets: KalshiMarket[];
  try {
    markets = await fetchKalshiMarkets();
    console.log(`Found ${markets.length} open markets closing in the next 48 hours`);
  } catch (e) {
    console.error('Failed to fetch Kalshi markets:', e);
    console.log('\nAlternative: manually specify market tickers in MANUAL_MARKETS below');
    process.exit(1);
  }

  if (markets.length === 0) {
    console.log('No suitable markets found. Try again closer to a market close time.');
    console.log('Best times: right before economic data releases (CPI, jobs, Fed rate decisions)');
    process.exit(0);
  }

  let committed = 0;

  for (const market of markets.slice(0, 10)) { // cap at 10 for seeding
    const sig = generateSignal(market);

    if (sig.confidence < 5500) { // minimum 55% to commit
      console.log(`\n[${market.ticker}] Skipping — not enough edge (midpoint too close to 50¢)`);
      continue;
    }

    const signalId      = keccak256(encodePacked(['string', 'string'], ['kalshi', market.ticker]));
    const reasoningHash = keccak256(toHex(sig.reasoning));
    const closeTime     = BigInt(Math.floor(new Date(market.close_time).getTime() / 1000));

    console.log(`\n[${market.ticker}] ${market.title}`);
    console.log(`  closes: ${market.close_time}`);
    console.log(`  signal: ${sig.direction}  confidence: ${sig.confidence / 100}%`);

    // 1. Commit to SignalRegistry
    try {
      const hash = await walletClient.writeContract({
        chain: null,
        address: SIGNAL_REGISTRY_ADDRESS,
        abi: REGISTRY_ABI,
        functionName: 'commitSignal',
        args: [signalId, 'kalshi', market.ticker, sig.direction, BigInt(sig.confidence), closeTime, reasoningHash],
      });
      await publicClient.waitForTransactionReceipt({ hash });
      console.log(`  ✓ committed onchain: ${hash}`);
    } catch (e) {
      console.error(`  ✗ onchain commit failed:`, e);
      continue;
    }

    // 2. Insert into Supabase agent_signals
    const { error } = await supabase.from('agent_signals').upsert({
      platform:            'kalshi',
      market_id:           `kalshi-${market.ticker}`,
      market_title:        market.title,
      direction:           sig.direction,
      confidence:          sig.confidence / 10000,
      reasoning:           sig.reasoning,
      status:              'active',
      expires_at:          market.close_time,
      signal_registry_id:  signalId,
    }, { onConflict: 'platform,market_id' });

    if (error) {
      console.error('  ✗ Supabase insert failed:', error.message);
    } else {
      console.log(`  ✓ inserted into agent_signals`);
    }

    committed++;
  }

  console.log(`\n─── Seeding complete ──────────────────────────────────────────`);
  console.log(`Committed: ${committed} Kalshi signals`);
  console.log('');
  console.log('When markets close, run:');
  console.log('  npx tsx scripts/resolve-real.ts');
  console.log('to trigger Chainlink Functions resolution for each committed signal.');
}

main().catch(e => { console.error(e); process.exit(1); });
