// ============================================================================
// Intelligence Advisor — Tool Definitions
//
// Four tools that assemble personalized context for a user's question.
// No reputation scores. Claude reasons directly from positions, signals,
// and portfolio state.
//
//   get_user_positions      User's open + recent resolved positions
//   get_active_signals      Current Market Scout signals, optionally filtered
//   get_portfolio_context   User's current copy trading allocations
//   get_market_context      Live signal state for specific market IDs
// ============================================================================

import type { Tool } from '../../core/types';
import { db } from '../../lib/supabase';

export function buildTools(): Tool[] {
  return [

    // ── get_user_positions ────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_user_positions',
        description:
          'Fetches a user\'s open positions and recent resolved positions. ' +
          'Use this for "how am I doing", "what am I in", "my positions", ' +
          'or any question about their current exposure and recent results.',
        input_schema: {
          type: 'object' as const,
          properties: {
            address: { type: 'string', description: 'User wallet address.' },
            limit:   { type: 'number', description: 'Max resolved positions to show (default 10).' },
          },
          required: ['address'],
        },
      },

      async execute(input) {
        const address = (input.address as string).toLowerCase();
        const limit   = Math.min(20, Number(input.limit ?? 10));

        const { data, error } = await db
          .from('agent_positions')
          .select('id, platform, market_id, market_title, direction, amount, currency, status, pnl, odds_at_entry, created_at, resolved_at')
          .eq('agent_wallet', address)
          .order('created_at', { ascending: false })
          .limit(limit + 20); // over-fetch to separate open vs resolved

        if (error) throw new Error(`get_user_positions: ${error.message}`);

        const all      = data ?? [];
        const open     = all.filter(p => p.status === 'open');
        const resolved = all.filter(p => p.status !== 'open').slice(0, limit);

        const won  = resolved.filter(p => p.status === 'won').length;
        const lost = resolved.filter(p => p.status === 'lost').length;
        const total_pnl = resolved.reduce((s, p) => s + (p.pnl ?? 0), 0);

        console.log(`[IntelligenceAdvisor] get_user_positions → ${address} (${open.length} open, ${resolved.length} resolved)`);

        return {
          address,
          open_positions: open.map(p => ({
            market_title: p.market_title,
            platform:     p.platform,
            market_id:    p.market_id,
            direction:    p.direction,
            amount:       p.amount,
            currency:     p.currency,
            odds_at_entry: p.odds_at_entry,
            opened_at:    p.created_at,
          })),
          recent_resolved: resolved.map(p => ({
            market_title: p.market_title,
            platform:     p.platform,
            direction:    p.direction,
            status:       p.status,
            pnl:          p.pnl,
            resolved_at:  p.resolved_at,
          })),
          summary: {
            open_count:    open.length,
            resolved_count: resolved.length,
            won,
            lost,
            win_rate: (won + lost) > 0
              ? parseFloat((won / (won + lost) * 100).toFixed(1)) + '%'
              : 'n/a',
            total_pnl: parseFloat(total_pnl.toFixed(4)),
          },
        };
      },
    },

    // ── get_active_signals ────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_active_signals',
        description:
          'Returns current active Market Scout signals. ' +
          'Use this for "what should I bet", "what opportunities are there", ' +
          '"signals", or any question about what the AI is seeing in the market. ' +
          'Optionally filter by platform or market IDs to cross-reference with user positions.',
        input_schema: {
          type: 'object' as const,
          properties: {
            platform: {
              type: 'string',
              description: 'Filter by platform (e.g. polymarket, manifold). Omit for all.',
            },
            market_ids: {
              type: 'array',
              items: { type: 'string' },
              description: 'Filter to specific market IDs — useful for matching signals to open positions.',
            },
            limit: {
              type: 'number',
              description: 'Max signals to return (default 10, max 30).',
            },
          },
          required: [],
        },
      },

      async execute(input) {
        const limit      = Math.min(30, Number(input.limit ?? 10));
        const platform   = input.platform as string | undefined;
        const market_ids = input.market_ids as string[] | undefined;

        let query = db
          .from('agent_signals')
          .select('id, platform, market_id, market_title, direction, confidence, reasoning, expires_at, created_at')
          .eq('status', 'active')
          .order('confidence', { ascending: false })
          .limit(limit);

        if (platform)                          query = query.eq('platform', platform);
        if (market_ids && market_ids.length)   query = query.in('market_id', market_ids);

        const { data, error } = await query;
        if (error) throw new Error(`get_active_signals: ${error.message}`);

        const signals = data ?? [];
        console.log(`[IntelligenceAdvisor] get_active_signals → ${signals.length} signals`);

        return {
          count: signals.length,
          signals: signals.map(s => ({
            id:           s.id,
            platform:     s.platform,
            market_id:    s.market_id,
            market_title: s.market_title,
            direction:    s.direction,
            confidence:   s.confidence,
            reasoning:    s.reasoning,
            expires_at:   s.expires_at,
          })),
        };
      },
    },

    // ── get_portfolio_context ─────────────────────────────────────────────────
    {
      definition: {
        name: 'get_portfolio_context',
        description:
          'Returns the user\'s current AI-managed copy trading allocations. ' +
          'Use this when the user asks about copy trading, who they\'re following, ' +
          'their portfolio, or "which traders am I copying".',
        input_schema: {
          type: 'object' as const,
          properties: {
            address: { type: 'string', description: 'User wallet address.' },
          },
          required: ['address'],
        },
      },

      async execute(input) {
        const address = (input.address as string).toLowerCase();

        const { data, error } = await db
          .from('agent_allocations')
          .select('trader_address, allocation_pct, platform, reasoning, updated_at')
          .eq('user_address', address)
          .eq('is_active', true)
          .order('allocation_pct', { ascending: false });

        if (error) throw new Error(`get_portfolio_context: ${error.message}`);

        const allocations = data ?? [];
        const total_pct   = allocations.reduce((s, a) => s + a.allocation_pct, 0);

        console.log(`[IntelligenceAdvisor] get_portfolio_context → ${address} (${allocations.length} allocations)`);

        return {
          address,
          copy_trading_active: allocations.length > 0,
          total_allocated_pct: total_pct,
          allocations: allocations.map(a => ({
            trader:         a.trader_address,
            allocation_pct: a.allocation_pct,
            platform:       a.platform,
            reasoning:      a.reasoning,
            last_updated:   a.updated_at,
          })),
        };
      },
    },

    // ── get_market_context ────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_market_context',
        description:
          'Looks up Market Scout\'s current signal state for specific market IDs. ' +
          'Use this when a user asks about a specific market they are in — to show ' +
          'whether the AI agrees or disagrees with their current position.',
        input_schema: {
          type: 'object' as const,
          properties: {
            market_ids: {
              type: 'array',
              items: { type: 'string' },
              description: 'Market IDs to look up signals for.',
            },
          },
          required: ['market_ids'],
        },
      },

      async execute(input) {
        const market_ids = input.market_ids as string[];

        const { data, error } = await db
          .from('agent_signals')
          .select('market_id, market_title, platform, direction, confidence, reasoning, status, expires_at')
          .in('market_id', market_ids)
          .order('created_at', { ascending: false });

        if (error) throw new Error(`get_market_context: ${error.message}`);

        const signals = data ?? [];
        console.log(`[IntelligenceAdvisor] get_market_context → ${signals.length} signals for ${market_ids.length} market(s)`);

        return {
          queried_markets: market_ids.length,
          signals_found:   signals.length,
          context: signals.map(s => ({
            market_id:    s.market_id,
            market_title: s.market_title,
            platform:     s.platform,
            direction:    s.direction,
            confidence:   s.confidence,
            reasoning:    s.reasoning,
            signal_status: s.status,
            expires_at:   s.expires_at,
          })),
        };
      },
    },
  ];
}
