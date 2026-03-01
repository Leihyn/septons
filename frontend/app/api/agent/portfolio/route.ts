import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/**
 * GET /api/agent/portfolio
 *
 * Returns the AI-managed portfolio for a given user address.
 * Includes current recommended allocations, total weight, and
 * the vault calls needed to apply the recommendations.
 *
 * Query params:
 *   address   user wallet address (required)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const address = searchParams.get('address');

  if (!address) {
    return NextResponse.json(
      { success: false, error: 'address query param required' },
      { status: 400 }
    );
  }

  try {
    // Active allocations (excluding the sentinel delegation row)
    const { data: allocations, error } = await supabase
      .from('agent_allocations')
      .select('*')
      .eq('user_address', address.toLowerCase())
      .eq('is_active', true)
      .neq('trader_address', '0x_portfolio_manager_sentinel')
      .order('allocation_pct', { ascending: false });

    if (error) throw error;

    // Delegation settings (sentinel row)
    const { data: sentinel } = await supabase
      .from('agent_allocations')
      .select('delegated_amount, max_bet_amount, last_rebalanced, performance_score')
      .eq('user_address', address.toLowerCase())
      .eq('trader_address', '0x_portfolio_manager_sentinel')
      .maybeSingle();

    const rows = allocations ?? [];
    const total_pct = rows.reduce((s, a) => s + a.allocation_pct, 0);

    // Build the vault call instructions for each allocation
    // (user's wallet must sign these — 1000 bps = 10%)
    const vault_calls = rows.map(a => ({
      function:        'follow',
      trader:          a.trader_address,
      allocation_bps:  a.allocation_pct * 100, // pct → bps
      max_bet_amount:  a.max_bet_amount,
      last_rebalanced: a.last_rebalanced,
    }));

    return NextResponse.json({
      success: true,
      delegated: !!sentinel,
      delegation: sentinel
        ? {
            amount_wei:       sentinel.delegated_amount,
            max_bet_amount:   sentinel.max_bet_amount,
            max_drawdown_pct: sentinel.performance_score,
            last_rebalanced:  sentinel.last_rebalanced,
          }
        : null,
      portfolio: {
        positions:         rows.length,
        total_allocated_pct: total_pct,
        allocations: rows.map(a => ({
          trader:            a.trader_address,
          allocation_pct:    a.allocation_pct,
          allocation_bps:    a.allocation_pct * 100,
          max_bet_amount:    a.max_bet_amount,
          performance_score: a.performance_score,
          last_rebalanced:   a.last_rebalanced,
          platform:          a.platform,
        })),
      },
      // Ready-to-use vault call params — frontend passes these to wagmi writeContract
      vault_calls,
      timestamp: Date.now(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[/api/agent/portfolio]', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
