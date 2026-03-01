import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/**
 * GET /api/agent/autonomous-stats
 *
 * Returns the Autonomous Trader's leaderboard profile, aggregate P&L,
 * win rate, and most recent positions. Used by the frontend to render
 * the agent's profile card on the leaderboard.
 */
export async function GET() {
  try {
    // ── Agent identity ──────────────────────────────────────────────────────
    const { data: agentWallet, error: walletError } = await supabase
      .from('agent_wallets')
      .select('*')
      .eq('agent_name', 'autonomous-trader')
      .single();

    if (walletError) throw walletError;

    // ── Aggregate stats from positions ─────────────────────────────────────
    const { data: allPositions, error: posError } = await supabase
      .from('agent_positions')
      .select('status, pnl, amount, direction, placed_at, is_simulation')
      .eq('agent_wallet', agentWallet?.wallet_address ?? '')
      .eq('platform', 'pancakeswap')
      .order('placed_at', { ascending: false });

    if (posError) throw posError;

    const positions = allPositions ?? [];
    const resolved  = positions.filter(p => ['won', 'lost', 'claimed'].includes(p.status));
    const wins      = resolved.filter(p => p.status === 'won' || p.status === 'claimed');
    const totalPnl  = resolved.reduce((s, p) => s + (p.pnl ?? 0), 0);
    const winRate   = resolved.length > 0 ? wins.length / resolved.length : 0;

    // ── Recent positions (last 10) ─────────────────────────────────────────
    const recent = positions.slice(0, 10).map(p => ({
      status:      p.status,
      direction:   p.direction,
      amount_bnb:  p.amount,
      pnl_bnb:     p.pnl,
      placed_at:   p.placed_at,
      is_simulation: p.is_simulation,
    }));

    return NextResponse.json({
      success: true,
      agent: {
        name:           'autonomous-trader',
        wallet_address: agentWallet?.wallet_address ?? null,
        septon_score:   agentWallet?.septon_score   ?? 0,
        is_active:      agentWallet?.is_active       ?? false,
      },
      stats: {
        total_bets:    positions.length,
        resolved_bets: resolved.length,
        wins:          wins.length,
        win_rate:      parseFloat(winRate.toFixed(4)),
        total_pnl_bnb: parseFloat(totalPnl.toFixed(6)),
        open_positions: positions.filter(p => p.status === 'open').length,
      },
      recent_positions: recent,
      timestamp: Date.now(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[/api/agent/autonomous-stats]', message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
