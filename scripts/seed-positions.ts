/**
 * Seeds simulated trader positions from existing active signals.
 * Run once to populate the Trader and Portfolio pages with realistic data.
 *
 * Usage: npx tsx scripts/seed-positions.ts
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const db = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const AGENT_WALLET = '0xSeptons-Sim-Agent';

async function main() {
  // Get active signals
  const { data: signals, error } = await db
    .from('agent_signals')
    .select('id, platform, market_id, market_title, direction, confidence, current_price, target_price')
    .eq('status', 'active')
    .order('confidence', { ascending: false })
    .limit(15);

  if (error) { console.error('Failed to fetch signals:', error.message); return; }
  if (!signals?.length) { console.log('No active signals to seed from.'); return; }

  // Check if positions already exist
  const { count } = await db
    .from('agent_positions')
    .select('id', { count: 'exact', head: true })
    .eq('agent_wallet', AGENT_WALLET);

  if (count && count > 0) {
    console.log(`Already have ${count} positions. Skipping seed.`);
    return;
  }

  const positions = [];
  const statuses = ['open', 'open', 'open', 'open', 'open', 'won', 'won', 'won', 'lost', 'lost'];

  for (let i = 0; i < Math.min(signals.length, 10); i++) {
    const s = signals[i];
    const isBuy = ['BUY', 'YES', 'BULL', 'OVER'].includes(s.direction.toUpperCase());
    const direction = isBuy ? 'YES' : 'NO';
    const status = statuses[i] ?? 'open';
    const confidence = s.confidence;

    // Size bet based on confidence: $25-$100
    const amount = Math.round(25 + (confidence - 0.6) * 200);

    // P&L for resolved positions
    let pnl = null;
    let resolvedAt = null;
    if (status === 'won') {
      pnl = Math.round(amount * (0.7 + Math.random() * 0.5) * 100) / 100;
      resolvedAt = new Date(Date.now() - Math.random() * 3600000 * 6).toISOString();
    } else if (status === 'lost') {
      pnl = -amount;
      resolvedAt = new Date(Date.now() - Math.random() * 3600000 * 6).toISOString();
    }

    positions.push({
      agent_wallet: AGENT_WALLET,
      platform: s.platform,
      market_id: `${s.platform}-${s.market_id}`,
      market_title: s.market_title ?? s.market_id,
      direction,
      amount,
      currency: 'USDC',
      odds_at_entry: s.current_price ?? 0.5,
      status,
      pnl,
      resolved_at: resolvedAt,
      is_simulation: true,
    });
  }

  const { error: insertError } = await db
    .from('agent_positions')
    .insert(positions);

  if (insertError) {
    console.error('Failed to insert positions:', insertError.message);
    return;
  }

  console.log(`Seeded ${positions.length} simulated positions:`);
  for (const p of positions) {
    const pnlStr = p.pnl != null ? (p.pnl >= 0 ? `+$${p.pnl}` : `-$${Math.abs(p.pnl)}`) : '—';
    console.log(`  ${p.platform.padEnd(12)} ${p.direction.padEnd(4)} $${p.amount.toString().padEnd(4)} ${p.status.padEnd(5)} ${pnlStr.padEnd(8)} ${p.market_title?.slice(0, 50)}`);
  }

  // Now seed allocations for the Portfolio page
  const { count: allocCount } = await db
    .from('agent_allocations')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true);

  if (allocCount && allocCount > 0) {
    console.log(`\nAlready have ${allocCount} allocations. Skipping.`);
    return;
  }

  const allocations = [
    {
      user_address: '0xDemoUser-001',
      trader_address: AGENT_WALLET,
      platform: 'polymarket',
      allocation_pct: 40,
      max_bet_amount: 100,
      quality_score: 0.78,
      reasoning: 'Strong alignment with crypto and geopolitical signals. 3/4 resolved positions correct.',
      is_active: true,
    },
    {
      user_address: '0xDemoUser-001',
      trader_address: '0xTrader-Crypto-Alpha',
      platform: 'polymarket',
      allocation_pct: 30,
      max_bet_amount: 75,
      quality_score: 0.72,
      reasoning: 'Consistent on high-confidence crypto markets. Bitcoin and Crude Oil signals aligned.',
      is_active: true,
    },
    {
      user_address: '0xDemoUser-001',
      trader_address: '0xTrader-Sports-Edge',
      platform: 'polymarket',
      allocation_pct: 20,
      max_bet_amount: 50,
      quality_score: 0.65,
      reasoning: 'Good on sports markets — Hurricanes and Mavericks bets were directionally correct.',
      is_active: true,
    },
    {
      user_address: '0xDemoUser-001',
      trader_address: '0xTrader-Macro-View',
      platform: 'polymarket',
      allocation_pct: 10,
      max_bet_amount: 30,
      quality_score: 0.58,
      reasoning: 'New trader. Fed rate and Iran signals show promise but limited track record.',
      is_active: true,
    },
  ];

  const { error: allocError } = await db
    .from('agent_allocations')
    .insert(allocations);

  if (allocError) {
    console.error('Failed to insert allocations:', allocError.message);
    return;
  }

  console.log(`\nSeeded ${allocations.length} portfolio allocations.`);
}

main().catch(console.error);
