/**
 * Check live predictions and their Polymarket resolution status.
 */
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkPolymarketResolution(conditionId: string): Promise<{ resolved: boolean; winner: string | null }> {
  try {
    const res = await fetch(`https://clob.polymarket.com/markets/${conditionId}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // Try gamma API as fallback
      const gammaRes = await fetch(`https://gamma-api.polymarket.com/markets?slug=${conditionId}`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!gammaRes.ok) return { resolved: false, winner: null };
      const gammaData = await gammaRes.json() as any[];
      if (gammaData.length === 0) return { resolved: false, winner: null };
      return { resolved: gammaData[0].closed === true, winner: null };
    }

    const data = await res.json() as any;
    const tokens = data.tokens ?? [];
    const winnerToken = tokens.find((t: any) => t.winner === true);

    if (!winnerToken) return { resolved: false, winner: null };
    return { resolved: true, winner: winnerToken.outcome || null };
  } catch (e) {
    return { resolved: false, winner: null };
  }
}

async function main() {
  console.log('Checking live predictions...\n');

  // Get all live predictions
  const { data: signals, error } = await supabase
    .from('agent_signals')
    .select('*')
    .eq('is_live_prediction', true)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Supabase error:', error.message);
    process.exit(1);
  }

  if (!signals || signals.length === 0) {
    console.log('No live predictions found in Supabase.');

    // Also check all active signals
    const { data: active } = await supabase
      .from('agent_signals')
      .select('id, platform, market_id, market_title, direction, confidence, status, expires_at, created_at')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(20);

    if (active && active.length > 0) {
      console.log(`\nFound ${active.length} active signals (not marked as live predictions):\n`);
      for (const s of active) {
        const exp = s.expires_at ? new Date(s.expires_at).toLocaleDateString() : 'no expiry';
        console.log(`  [${s.direction}] ${(s.market_title || s.market_id).slice(0, 60)}`);
        console.log(`    platform=${s.platform} conf=${s.confidence} expires=${exp}`);
      }
    }
    return;
  }

  console.log(`Found ${signals.length} live predictions:\n`);

  let resolved = 0;
  let correct = 0;
  let pending = 0;

  for (const sig of signals) {
    const title = (sig.market_title || sig.market_id).slice(0, 60);
    const conditionId = sig.market_id?.replace('poly-', '') || '';
    const expiresAt = sig.expires_at ? new Date(sig.expires_at) : null;
    const daysLeft = expiresAt ? Math.round((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;

    console.log(`[${sig.direction}] ${title}`);
    console.log(`  market_id: ${sig.market_id}`);
    console.log(`  confidence: ${sig.confidence}`);
    console.log(`  expires: ${expiresAt?.toISOString() || 'unknown'} (${daysLeft !== null ? daysLeft + 'd' : '?'})`);
    console.log(`  signal_registry_id: ${sig.signal_registry_id || 'none'}`);
    console.log(`  onchain_tx: ${sig.onchain_tx_hash || 'none'}`);
    console.log(`  status: ${sig.status}`);

    // Check Polymarket
    if (conditionId && conditionId.length > 5) {
      const result = await checkPolymarketResolution(conditionId);
      if (result.resolved) {
        const isCorrect = sig.direction?.toUpperCase() === result.winner?.toUpperCase();
        console.log(`  RESOLVED: winner=${result.winner}, ours=${sig.direction} => ${isCorrect ? 'CORRECT' : 'WRONG'}`);
        resolved++;
        if (isCorrect) correct++;
      } else {
        console.log(`  PENDING (market not yet resolved)`);
        pending++;
      }
    } else {
      console.log(`  Cannot check resolution (no valid conditionId)`);
      pending++;
    }
    console.log();
  }

  console.log('── Summary ──────────────────────────────────────────');
  console.log(`Total live predictions: ${signals.length}`);
  console.log(`Resolved: ${resolved}  Correct: ${correct}  Pending: ${pending}`);
  if (resolved > 0) {
    console.log(`Real accuracy: ${correct}/${resolved} = ${((correct / resolved) * 100).toFixed(1)}%`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
