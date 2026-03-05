// ============================================================================
// Portfolio Manager — Tool Definitions
//
// Five tools. No scores. Claude reasons about thesis alignment directly.
//
//   get_active_signals       Current Market Scout signals
//   get_trader_stats         Raw win/loss/position history for a trader wallet
//   get_current_portfolio    User's current AI-managed allocations
//   update_allocation        Write/update a recommended allocation
//   remove_allocation        Mark an allocation inactive (drop a trader)
// ============================================================================

import type { Tool } from '../../core/types';
import { db } from '../../lib/supabase';

export function buildTools(): Tool[] {
  return [

    // ── get_active_signals ────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_active_signals',
        description:
          'Returns active Market Scout signals. Use this to understand what the AI ' +
          'currently sees in the market — direction, confidence, and reasoning per signal. ' +
          'Cross-reference these against traders\' open positions to assess thesis alignment.',
        input_schema: {
          type: 'object' as const,
          properties: {
            platform: {
              type: 'string',
              description: 'Filter by platform (e.g. polymarket, manifold). Omit for all platforms.',
            },
            limit: {
              type: 'number',
              description: 'Max signals to return (default 20).',
            },
          },
          required: [],
        },
      },

      async execute(input) {
        const limit    = Math.min(50, Number(input.limit ?? 20));
        const platform = input.platform as string | undefined;

        let query = db
          .from('agent_signals')
          .select('id, platform, market_id, market_title, direction, confidence, reasoning, expires_at, created_at')
          .eq('status', 'active')
          .order('confidence', { ascending: false })
          .limit(limit);

        if (platform) query = query.eq('platform', platform);

        const { data, error } = await query;
        if (error) throw new Error(`get_active_signals: ${error.message}`);

        const signals = data ?? [];
        console.log(`[PortfolioManager] get_active_signals → ${signals.length} signals`);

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

    // ── get_trader_stats ──────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_trader_stats',
        description:
          'Returns raw position history for a trader wallet: wins, losses, open positions, ' +
          'total PnL, and which markets they are currently in. ' +
          'Use this to assess a trader\'s recent form and whether their current bets ' +
          'align with or contradict active Market Scout signals.',
        input_schema: {
          type: 'object' as const,
          properties: {
            trader_address: {
              type: 'string',
              description: 'Trader wallet address.',
            },
          },
          required: ['trader_address'],
        },
      },

      async execute(input) {
        const trader = (input.trader_address as string).toLowerCase();

        const { data, error } = await db
          .from('agent_positions')
          .select('id, platform, market_id, market_title, direction, amount, currency, status, pnl, created_at, resolved_at')
          .eq('agent_wallet', trader)
          .order('created_at', { ascending: false })
          .limit(50);

        if (error) throw new Error(`get_trader_stats: ${error.message}`);

        const positions = data ?? [];
        const won   = positions.filter(p => p.status === 'won').length;
        const lost  = positions.filter(p => p.status === 'lost').length;
        const open  = positions.filter(p => p.status === 'open');
        const total = won + lost;
        const total_pnl = positions.reduce((s, p) => s + (p.pnl ?? 0), 0);

        console.log(`[PortfolioManager] get_trader_stats → ${trader} (${won}W/${lost}L, ${open.length} open)`);

        return {
          trader_address: trader,
          summary: {
            total_resolved: total,
            won,
            lost,
            win_rate: total > 0 ? parseFloat((won / total * 100).toFixed(1)) + '%' : 'n/a',
            total_pnl: parseFloat(total_pnl.toFixed(4)),
            open_positions: open.length,
          },
          open_positions: open.map(p => ({
            market_id:    p.market_id,
            market_title: p.market_title,
            platform:     p.platform,
            direction:    p.direction,
            amount:       p.amount,
            currency:     p.currency,
          })),
          recent_resolved: positions
            .filter(p => p.status !== 'open')
            .slice(0, 10)
            .map(p => ({
              market_title: p.market_title,
              platform:     p.platform,
              direction:    p.direction,
              status:       p.status,
              pnl:          p.pnl,
            })),
        };
      },
    },

    // ── get_current_portfolio ─────────────────────────────────────────────────
    {
      definition: {
        name: 'get_current_portfolio',
        description:
          'Returns the current AI-managed allocation recommendations for a user. ' +
          'Shows which traders are recommended and at what allocation %.',
        input_schema: {
          type: 'object' as const,
          properties: {
            user_address: {
              type: 'string',
              description: "The delegating user's wallet address.",
            },
          },
          required: ['user_address'],
        },
      },

      async execute(input) {
        const user_address = (input.user_address as string).toLowerCase();

        const { data, error } = await db
          .from('agent_allocations')
          .select('trader_address, allocation_pct, platform, reasoning, updated_at')
          .eq('user_address', user_address)
          .eq('is_active', true)
          .order('allocation_pct', { ascending: false });

        if (error) throw new Error(`get_current_portfolio: ${error.message}`);

        const allocations = data ?? [];
        const total_pct   = allocations.reduce((s, a) => s + a.allocation_pct, 0);

        return {
          user_address,
          positions:           allocations.length,
          total_allocated_pct: total_pct,
          allocations: allocations.map(a => ({
            trader:         a.trader_address,
            allocation_pct: a.allocation_pct,
            platform:       a.platform,
            reasoning:      a.reasoning,
            updated_at:     a.updated_at,
          })),
        };
      },
    },

    // ── update_allocation ─────────────────────────────────────────────────────
    {
      definition: {
        name: 'update_allocation',
        description:
          'Creates or updates an AI-recommended allocation for a user-trader pair. ' +
          'allocation_pct is a percentage (e.g. 25 = 25%). ' +
          'reasoning should explain why this trader is worth copying right now, ' +
          'referencing their recent positions and how they align with active signals.',
        input_schema: {
          type: 'object' as const,
          properties: {
            user_address: {
              type: 'string',
              description: "Delegating user's wallet address.",
            },
            trader_address: {
              type: 'string',
              description: 'Trader to follow.',
            },
            allocation_pct: {
              type: 'number',
              description: 'Percentage of delegated funds to allocate (1–40).',
            },
            platform: {
              type: 'string',
              description: 'Target platform (optional, null = all).',
            },
            reasoning: {
              type: 'string',
              description: 'Why this allocation was chosen — reference signal alignment and recent form.',
            },
          },
          required: ['user_address', 'trader_address', 'allocation_pct', 'reasoning'],
        },
      },

      async execute(input) {
        const {
          user_address, trader_address, allocation_pct, platform, reasoning,
        } = input as {
          user_address: string; trader_address: string; allocation_pct: number;
          platform?: string; reasoning: string;
        };

        if (allocation_pct < 1 || allocation_pct > 40) {
          return { error: 'allocation_pct must be between 1 and 40' };
        }

        const { error } = await db
          .from('agent_allocations')
          .upsert({
            user_address:   user_address.toLowerCase(),
            trader_address: trader_address.toLowerCase(),
            allocation_pct,
            platform:       platform ?? null,
            reasoning:      reasoning ?? null,
            is_active:      true,
            updated_at:     new Date().toISOString(),
          }, {
            onConflict: 'user_address,trader_address',
          });

        if (error) throw new Error(`update_allocation: ${error.message}`);

        console.log(`[PortfolioManager] Allocated ${allocation_pct}% → ${trader_address} for ${user_address}`);
        return { updated: true, user_address, trader_address, allocation_pct };
      },
    },

    // ── remove_allocation ─────────────────────────────────────────────────────
    {
      definition: {
        name: 'remove_allocation',
        description:
          'Marks a trader allocation as inactive. Use when a trader\'s current positions ' +
          'contradict active signals (thesis misalignment) or their recent form has deteriorated.',
        input_schema: {
          type: 'object' as const,
          properties: {
            user_address: {
              type: 'string',
              description: "Delegating user's wallet address.",
            },
            trader_address: {
              type: 'string',
              description: 'Trader to remove.',
            },
            reason: {
              type: 'string',
              description: 'Why this trader is being removed — be specific about what changed.',
            },
          },
          required: ['user_address', 'trader_address', 'reason'],
        },
      },

      async execute(input) {
        const { user_address, trader_address, reason } = input as {
          user_address: string; trader_address: string; reason: string;
        };

        const { error } = await db
          .from('agent_allocations')
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq('user_address', user_address.toLowerCase())
          .eq('trader_address', trader_address.toLowerCase());

        if (error) throw new Error(`remove_allocation: ${error.message}`);

        console.log(`[PortfolioManager] Removed ${trader_address} from ${user_address}: ${reason}`);
        return { removed: true, trader_address, reason };
      },
    },
  ];
}
