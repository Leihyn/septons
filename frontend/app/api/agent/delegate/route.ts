import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/**
 * POST /api/agent/delegate
 *
 * Sets up (or updates) a user's AI delegation.
 * Writes to agent_allocations with a placeholder entry that signals the
 * Portfolio Manager this user wants AI management.
 *
 * Body:
 *   user_address      string   user's wallet address
 *   delegated_amount  string   total amount in wei the user wants managed
 *   max_drawdown_pct  number   hard stop-loss % (e.g. 20 = 20%)
 *   max_bet_amount    string   per-trade cap in wei
 *
 * The Portfolio Manager picks this up on its next rebalance cycle and fills
 * in the actual trader allocations.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as {
      user_address: string;
      delegated_amount?: string;
      max_drawdown_pct?: number;
      max_bet_amount?: string;
    };

    const { user_address, delegated_amount, max_drawdown_pct, max_bet_amount } = body;

    if (!user_address) {
      return NextResponse.json(
        { success: false, error: 'user_address is required' },
        { status: 400 }
      );
    }

    // Write a sentinel row that signals "this user has delegated"
    // The Portfolio Manager's rebalanceAll() detects users with is_active=true rows
    // and builds their portfolio.
    const { error } = await supabase
      .from('agent_allocations')
      .upsert({
        user_address:     user_address.toLowerCase(),
        trader_address:   '0x_portfolio_manager_sentinel', // sentinel value
        allocation_pct:   0,
        max_bet_amount:   max_bet_amount ?? '50000000000000000',
        delegated_amount: delegated_amount ?? '0',
        is_active:        true,
        last_rebalanced:  new Date().toISOString(),
        updated_at:       new Date().toISOString(),
        // Store settings in metadata via performance_score field for now
        // Phase 8: dedicated delegation_settings table
        performance_score: max_drawdown_pct ?? 20,
      }, {
        onConflict: 'user_address,trader_address',
      });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Delegation registered. The Portfolio Manager will build your portfolio on the next rebalance cycle (daily at midnight UTC).',
      user_address,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[/api/agent/delegate]', message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/agent/delegate
 *
 * Cancels AI delegation for a user. Deactivates all their allocations.
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_address = searchParams.get('user_address');

    if (!user_address) {
      return NextResponse.json(
        { success: false, error: 'user_address query param required' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('agent_allocations')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('user_address', user_address.toLowerCase());

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'AI delegation cancelled. Your vault follows remain unchanged — you must unfollow traders manually via the vault UI.',
      user_address,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
