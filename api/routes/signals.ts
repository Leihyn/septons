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
import { fetchHeadlines, extractTrending, type Headline } from '../../lib/news';

export async function listSignals(c: Context): Promise<Response> {
  const tenant = c.get('tenant') as TenantConfig | undefined;
  const isFree = !tenant || tenant.tier === 'free';

  const platform      = c.req.query('platform');
  const direction     = c.req.query('direction');
  const minConf       = parseFloat(c.req.query('minConfidence') ?? '0');
  const requestedLimit = parseInt(c.req.query('limit') ?? '50');
  const limit         = isFree ? Math.min(10, requestedLimit) : Math.min(100, requestedLimit);

  const status = c.req.query('status') ?? 'active';

  let query = db
    .from('agent_signals')
    .select('id, platform, market_id, market_title, direction, outcome, current_price, target_price, confidence, reasoning, headlines, status, expires_at, created_at, signal_registry_id, onchain_tx_hash, is_live_prediction')
    .eq('status', status)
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

export async function createSignal(c: Context): Promise<Response> {
  const body = await c.req.json() as {
    platform?: string;
    market_title: string;
    direction: string;
    confidence: number;
    current_price?: number;
    target_price?: number;
    reasoning?: string;
  };

  if (!body.market_title || !body.direction || !body.confidence) {
    return c.json({ error: 'market_title, direction, and confidence are required' }, 400);
  }

  const direction = body.direction.toUpperCase();
  if (!['BUY', 'SELL', 'YES', 'NO'].includes(direction)) {
    return c.json({ error: 'direction must be BUY, SELL, YES, or NO' }, 400);
  }

  const confidence = Math.max(0, Math.min(1, body.confidence));
  const platform = body.platform ?? 'polymarket';
  const slug = body.market_title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  const marketId = `${platform}-user-${slug}-${Date.now().toString(36)}`;

  const { data, error } = await db
    .from('agent_signals')
    .insert({
      platform,
      market_id: marketId,
      market_title: body.market_title,
      direction,
      outcome: direction === 'BUY' || direction === 'YES' ? 'Yes' : 'No',
      confidence,
      current_price: body.current_price ?? null,
      target_price: body.target_price ?? null,
      reasoning: body.reasoning ?? `Manual signal: ${direction} at ${(confidence * 100).toFixed(0)}% confidence`,
      status: 'active',
      expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    })
    .select('id, market_title, direction, confidence, status')
    .single();

  if (error) return c.json({ error: error.message }, 500);
  return c.json({ signal: data }, 201);
}

export async function getTrending(c: Context): Promise<Response> {
  // Fetch headlines + active signal titles in parallel
  const [headlines, signalsResult] = await Promise.all([
    fetchHeadlines(30),
    db.from('agent_signals')
      .select('market_title, headlines')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  const signalTitles = (signalsResult.data ?? []).map(s => s.market_title as string);

  // Also include stored headlines from signals
  const storedHeadlines: Headline[] = [];
  for (const s of signalsResult.data ?? []) {
    const h = s.headlines as Headline[] | null;
    if (Array.isArray(h)) storedHeadlines.push(...h);
  }

  const allHeadlines = [...headlines, ...storedHeadlines];
  const trending = extractTrending(allHeadlines, signalTitles);

  return c.json({ trending, headlines: allHeadlines.slice(0, 30), headlineCount: allHeadlines.length, signalCount: signalTitles.length });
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
