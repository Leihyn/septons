// ============================================================================
// Data Routes
//
// GET /positions    — Autonomous Trader open/resolved positions
// GET /allocations  — Portfolio Manager recommendations
// ============================================================================

import type { Context } from 'hono';
import { db } from '../../lib/supabase';

export async function listPositions(c: Context): Promise<Response> {
  const limit  = Math.min(100, parseInt(c.req.query('limit') ?? '50'));
  const status = c.req.query('status');

  let query = db
    .from('agent_positions')
    .select('id, agent_wallet, platform, market_id, market_title, direction, amount, currency, odds_at_entry, potential_payout, tx_hash, status, pnl, is_simulation, resolved_at, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) return c.json({ error: error.message }, 500);
  return c.json({ positions: data ?? [], count: (data ?? []).length });
}

export async function listAllocations(c: Context): Promise<Response> {
  const { data, error } = await db
    .from('agent_allocations')
    .select('id, user_address, trader_address, platform, allocation_pct, max_bet_amount, quality_score, reasoning, is_active, created_at, updated_at')
    .order('allocation_pct', { ascending: false });

  if (error) return c.json({ error: error.message }, 500);
  return c.json({ allocations: data ?? [], count: (data ?? []).length });
}
