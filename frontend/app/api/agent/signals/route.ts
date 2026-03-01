import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/**
 * GET /api/agent/signals
 *
 * Returns active Market Scout signals, newest first.
 *
 * Query params:
 *   platform   filter by platform (e.g. ?platform=polymarket)
 *   limit      max results (default 20, max 100)
 *   status     'active' | 'expired' | 'acted_on' | 'all' (default: 'active')
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const platform = searchParams.get('platform');
  const limit    = Math.min(100, parseInt(searchParams.get('limit') ?? '20'));
  const status   = searchParams.get('status') ?? 'active';

  try {
    let query = supabase
      .from('agent_signals')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (status !== 'all') {
      query = query.eq('status', status);
    }
    if (platform) {
      query = query.eq('platform', platform);
    }

    const { data, error } = await query;

    if (error) throw error;

    return NextResponse.json({
      success: true,
      data: data ?? [],
      count: data?.length ?? 0,
      timestamp: Date.now(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[/api/agent/signals] Error:', message);
    return NextResponse.json(
      { success: false, data: [], count: 0, error: message },
      { status: 500 }
    );
  }
}
