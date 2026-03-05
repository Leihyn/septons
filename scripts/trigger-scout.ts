import 'dotenv/config';
import { MarketScout } from '../agents/market-scout/index';
import { createClient } from '@supabase/supabase-js';

async function main() {
  const scout = new MarketScout();
  console.log('Triggering Market Scout tick...');
  await scout.tick();
  console.log('Tick complete');

  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data, error } = await db
    .from('agent_signals')
    .select('platform, market_title, direction, confidence')
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) { console.log('DB error:', error.message); return; }
  console.log('\nSignals in DB:', data?.length ?? 0);
  data?.forEach(s => console.log(' -', s.platform, '|', s.direction, '@', s.confidence, '|', (s.market_title ?? '').slice(0, 60)));
}

main().catch(console.error).finally(() => process.exit(0));
