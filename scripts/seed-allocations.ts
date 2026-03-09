import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function main() {
  const allocations = [
    {
      user_address: '0xDemoUser-001',
      trader_address: '0xSeptons-Sim-Agent',
      platform: 'polymarket',
      allocation_pct: 40,
      max_bet_amount: 100,
      reasoning: 'Strong alignment with crypto and geopolitical signals. 3/4 resolved positions correct.',
      is_active: true,
    },
    {
      user_address: '0xDemoUser-001',
      trader_address: '0xTrader-Crypto-Alpha',
      platform: 'polymarket',
      allocation_pct: 30,
      max_bet_amount: 75,
      reasoning: 'Consistent on high-confidence crypto markets. Bitcoin and Crude Oil signals aligned.',
      is_active: true,
    },
    {
      user_address: '0xDemoUser-001',
      trader_address: '0xTrader-Sports-Edge',
      platform: 'polymarket',
      allocation_pct: 20,
      max_bet_amount: 50,
      reasoning: 'Good on sports markets — Hurricanes and Mavericks bets directionally correct.',
      is_active: true,
    },
    {
      user_address: '0xDemoUser-001',
      trader_address: '0xTrader-Macro-View',
      platform: 'polymarket',
      allocation_pct: 10,
      max_bet_amount: 30,
      reasoning: 'New trader. Fed rate and Iran signals show promise but limited track record.',
      is_active: true,
    },
  ];

  const { error } = await db.from('agent_allocations').insert(allocations);
  if (error) console.error('Error:', error.message);
  else console.log('Seeded 4 allocations');
}

main().catch(console.error);
