// ============================================================================
// Signals Routes
//
// GET /signals        — recent active signals (public)
// GET /signals/:id    — single signal (public)
//
// Free tier: last 10 signals only.
// Starter/Pro: full access with filters.
// ============================================================================

import type { Context } from 'hono';
import { db } from '../../lib/supabase';
import type { TenantConfig } from '../../config/tenants';

export async function listSignals(c: Context): Promise<Response> {
  const tenant = c.get('tenant') as TenantConfig | undefined;
  const isFree = !tenant || tenant.tier === 'free';

  const platform      = c.req.query('platform');
  const direction     = c.req.query('direction');
  const minConf       = parseFloat(c.req.query('minConfidence') ?? '0');
  const requestedLimit = parseInt(c.req.query('limit') ?? '50');
  const limit         = isFree ? Math.min(10, requestedLimit) : Math.min(100, requestedLimit);

  let query = db
    .from('agent_signals')
    .select('id, platform, market_id, market_title, direction, outcome, current_price, target_price, confidence, reasoning, headlines, status, expires_at, created_at')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (platform)  query = query.eq('platform', platform);
  if (direction) query = query.eq('direction', direction.toUpperCase());
  if (minConf > 0) query = query.gte('confidence', minConf);

  // Pro tenants can filter by their own tenant_id
  if (tenant?.tier === 'pro' && c.req.query('mySignals') === 'true') {
    query = query.eq('tenant_id', tenant.id);
  }

  const { data, error } = await query;
  if (error) return c.json({ error: error.message }, 500);

  return c.json({
    signals: data ?? [],
    count:   (data ?? []).length,
    tier:    tenant?.tier ?? 'free',
  });
}

export async function getSignal(c: Context): Promise<Response> {
  const id = c.req.param('id');

  const { data, error } = await db
    .from('agent_signals')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error)  return c.json({ error: error.message }, 500);
  if (!data)  return c.json({ error: 'Signal not found' }, 404);

  return c.json(data);
}
