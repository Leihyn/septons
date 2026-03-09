/**
 * Seed demo-quality headlines into existing active signals.
 *
 * Prerequisites:
 *   1. Run migrations/001_add_signal_columns.sql in Supabase SQL editor first.
 *   2. Ensure at least some active signals exist (run trigger-scout.ts).
 *
 * Usage:
 *   npx tsx scripts/seed-demo-headlines.ts
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

// Demo headlines matched to common prediction market topics — March 2026
const DEMO_HEADLINES: Record<string, { title: string; source: string; publishedAt: string; url: string }[]> = {
  'fed|fomc|interest rate|federal reserve': [
    { title: 'Fed holds rates steady at March FOMC — inflation progress "insufficient" for cuts', source: 'wsj.com', publishedAt: '2026-03-03T14:00:00Z', url: 'https://wsj.com' },
    { title: 'Powell: Fed not in rush to cut despite slowing GDP', source: 'reuters.com', publishedAt: '2026-03-03T10:30:00Z', url: 'https://reuters.com' },
    { title: 'CME FedWatch: 96% probability of hold at March 19 meeting', source: 'cmegroup.com', publishedAt: '2026-03-04T09:00:00Z', url: 'https://cmegroup.com' },
  ],
  'bitcoin|btc|crypto': [
    { title: 'Bitcoin retreats to $83k as macro uncertainty weighs on risk assets', source: 'coindesk.com', publishedAt: '2026-03-04T08:00:00Z', url: 'https://coindesk.com' },
    { title: 'Galaxy Digital: BTC needs catalyst for $100k — tariff risk is ceiling, not floor', source: 'bloomberg.com', publishedAt: '2026-03-03T16:00:00Z', url: 'https://bloomberg.com' },
    { title: 'Crypto liquidations top $400M as dollar strengthens on tariff fears', source: 'theblock.co', publishedAt: '2026-03-04T07:30:00Z', url: 'https://theblock.co' },
  ],
  'iran|strike|israel': [
    { title: 'Iran supreme leader dismisses US-brokered ceasefire talks', source: 'bbc.com', publishedAt: '2026-03-04T11:00:00Z', url: 'https://bbc.com' },
    { title: 'IDF: No imminent strike authorization, despite intelligence on Iranian nuclear activity', source: 'haaretz.com', publishedAt: '2026-03-03T20:00:00Z', url: 'https://haaretz.com' },
    { title: 'US State Dept warns of consequences if Iran enrichment passes 90%', source: 'reuters.com', publishedAt: '2026-03-04T06:00:00Z', url: 'https://reuters.com' },
  ],
  'gpt|openai|ai model': [
    { title: 'OpenAI roadmap leak suggests GPT-5 scheduled for Q2, not March', source: 'techcrunch.com', publishedAt: '2026-03-03T18:00:00Z', url: 'https://techcrunch.com' },
    { title: 'Sam Altman: "GPT-5 will ship when it is ready" — no March commitment', source: 'theverge.com', publishedAt: '2026-03-02T14:00:00Z', url: 'https://theverge.com' },
    { title: 'Anthropic Claude 4 challenges GPT-5 narrative — model race heating up', source: 'wired.com', publishedAt: '2026-03-04T10:00:00Z', url: 'https://wired.com' },
  ],
  'crude oil|oil|cl ': [
    { title: 'Oil prices surge past $79 on Middle East tensions, OPEC+ holds output steady', source: 'reuters.com', publishedAt: '2026-03-05T08:00:00Z', url: 'https://reuters.com' },
    { title: 'EIA: US crude inventories draw 2.1M barrels — bullish for March contracts', source: 'bloomberg.com', publishedAt: '2026-03-04T15:00:00Z', url: 'https://bloomberg.com' },
  ],
  'paradex|token|launch': [
    { title: 'Paradex teases "something big" on X — community speculates token launch', source: 'theblock.co', publishedAt: '2026-03-04T12:00:00Z', url: 'https://theblock.co' },
    { title: 'DeFi protocol Paradex sees 400% volume spike ahead of rumored airdrop', source: 'coindesk.com', publishedAt: '2026-03-05T09:00:00Z', url: 'https://coindesk.com' },
  ],
};

function matchHeadlines(title: string) {
  const t = title.toLowerCase();
  for (const [pattern, headlines] of Object.entries(DEMO_HEADLINES)) {
    const keys = pattern.split('|');
    if (keys.some(k => t.includes(k))) {
      return headlines;
    }
  }
  return null;
}

async function main() {
  const { data: signals, error } = await db
    .from('agent_signals')
    .select('id, market_title, direction, outcome, current_price, target_price')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    console.error('Failed to fetch signals:', error.message);
    process.exit(1);
  }

  console.log(`Found ${signals?.length ?? 0} active signals\n`);

  let updated = 0;
  for (const s of signals ?? []) {
    const headlines = matchHeadlines(s.market_title ?? '');
    if (!headlines) continue;

    const { error: err } = await db
      .from('agent_signals')
      .update({ headlines })
      .eq('id', s.id);

    if (err) {
      console.error(`  [FAIL] ${s.market_title?.slice(0, 60)}: ${err.message}`);
      if (err.message.includes('headlines')) {
        console.error('\n  ⚠ headlines column missing — run migrations/001_add_signal_columns.sql first');
        process.exit(1);
      }
    } else {
      console.log(`  [OK] ${s.market_title?.slice(0, 60)} → ${headlines.length} headlines`);
      updated++;
    }
  }

  console.log(`\nUpdated ${updated} signals with demo headlines`);
}

main().catch(console.error).finally(() => process.exit(0));
