// ============================================================================
// Portfolio Manager — Tool Definitions
//
// Six tools for signal portfolio management with agent-to-agent coordination.
//
//   get_active_signals       Current Market Scout signals
//   get_signal_portfolio     Current exposure across signals
//   update_allocation        Adjust allocation for a signal
//   query_advisor            Ask Intelligence Advisor a question
//   trigger_trader           Tell Autonomous Trader to act on a signal
//   get_portfolio_summary    Aggregate stats for the portfolio
// ============================================================================

import type { Tool } from '../../core/types';
import type { PortfolioManager } from './index';
import { db } from '../../lib/supabase';

export function buildTools(pm: PortfolioManager): Tool[] {
  return [

    // ── get_active_signals ────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_active_signals',
        description:
          'Returns active Market Scout signals with confidence, direction, platform, and pricing. ' +
          'Use this to identify which signals deserve portfolio allocation.',
        input_schema: {
          type: 'object' as const,
          properties: {
            limit: {
              type: 'number',
              description: 'Max signals to return (default 20).',
            },
          },
          required: [],
        },
      },

      async execute(input) {
        const limit = Math.min(50, Number(input.limit ?? 20));

        const { data, error } = await db
          .from('agent_signals')
          .select('id, platform, market_id, market_title, direction, confidence, reasoning, current_price, target_price, expires_at, onchain_tx_hash, created_at')
          .eq('status', 'active')
          .order('confidence', { ascending: false })
          .limit(limit);

        if (error) throw new Error(`get_active_signals: ${error.message}`);

        const signals = data ?? [];
        console.log(`[PortfolioManager] get_active_signals -> ${signals.length} signals`);

        return {
          count: signals.length,
          signals: signals.map(s => ({
            id:           s.id,
            platform:     s.platform,
            market_id:    s.market_id,
            market_title: s.market_title,
            direction:    s.direction,
            confidence:   s.confidence,
            price_edge:   s.current_price && s.target_price
              ? `${(s.current_price * 100).toFixed(0)}c -> ${(s.target_price * 100).toFixed(0)}c`
              : null,
            on_chain:     !!s.onchain_tx_hash,
            expires_at:   s.expires_at,
          })),
        };
      },
    },

    // ── get_signal_portfolio ──────────────────────────────────────────────────
    {
      definition: {
        name: 'get_signal_portfolio',
        description:
          'Returns current portfolio exposure: open positions across signals, total allocation, ' +
          'direction balance (long vs short), and platform concentration.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute() {
        const { data: positions, error } = await db
          .from('agent_positions')
          .select('id, platform, market_id, market_title, direction, amount, currency, status, pnl, created_at')
          .eq('status', 'open')
          .order('created_at', { ascending: false });

        if (error) throw new Error(`get_signal_portfolio: ${error.message}`);

        const pos = positions ?? [];

        // Compute exposure metrics
        const totalExposure = pos.reduce((s, p) => s + (p.amount ?? 0), 0);
        const byDirection: Record<string, number> = {};
        const byPlatform: Record<string, number> = {};

        for (const p of pos) {
          const dir = (p.direction ?? 'unknown').toUpperCase();
          byDirection[dir] = (byDirection[dir] ?? 0) + (p.amount ?? 0);
          byPlatform[p.platform] = (byPlatform[p.platform] ?? 0) + (p.amount ?? 0);
        }

        // Also get resolved positions for recent performance
        const { data: resolved } = await db
          .from('agent_positions')
          .select('pnl, status')
          .in('status', ['won', 'lost', 'claimed'])
          .order('resolved_at', { ascending: false })
          .limit(20);

        const recentPnl = (resolved ?? []).reduce((s, p) => s + (p.pnl ?? 0), 0);
        const wins = (resolved ?? []).filter(p => p.status === 'won' || p.status === 'claimed').length;
        const losses = (resolved ?? []).filter(p => p.status === 'lost').length;

        return {
          open_positions: pos.length,
          total_exposure: totalExposure,
          direction_balance: byDirection,
          platform_concentration: byPlatform,
          positions: pos.map(p => ({
            market_id:    p.market_id,
            market_title: p.market_title,
            platform:     p.platform,
            direction:    p.direction,
            amount:       p.amount,
            currency:     p.currency,
          })),
          recent_performance: {
            resolved: wins + losses,
            wins,
            losses,
            win_rate: (wins + losses) > 0 ? `${Math.round(wins / (wins + losses) * 100)}%` : 'n/a',
            total_pnl: parseFloat(recentPnl.toFixed(2)),
          },
        };
      },
    },

    // ── update_allocation ────────────────────────────────────────────────────
    {
      definition: {
        name: 'update_allocation',
        description:
          'Records a portfolio allocation decision for a signal. ' +
          'Tracks how much of the portfolio should be exposed to this signal and why. ' +
          'Use reasoning to explain the thesis — reference signal confidence and portfolio balance.',
        input_schema: {
          type: 'object' as const,
          properties: {
            signal_id: {
              type: 'string',
              description: 'The signal ID to allocate to.',
            },
            allocation_pct: {
              type: 'number',
              description: 'Target allocation percentage (1-40). 0 to close.',
            },
            reasoning: {
              type: 'string',
              description: 'Why this allocation — reference confidence, diversification, or advisor insight.',
            },
          },
          required: ['signal_id', 'allocation_pct', 'reasoning'],
        },
      },

      async execute(input) {
        const { signal_id, allocation_pct, reasoning } = input as {
          signal_id: string; allocation_pct: number; reasoning: string;
        };

        if (allocation_pct < 0 || allocation_pct > 40) {
          return { error: 'allocation_pct must be between 0 and 40' };
        }

        // Get signal details for the allocation record
        const { data: signal } = await db
          .from('agent_signals')
          .select('platform, market_id, market_title, direction, confidence')
          .eq('id', signal_id)
          .single();

        if (!signal) return { error: `Signal ${signal_id} not found` };

        const { error } = await db
          .from('agent_allocations')
          .upsert({
            user_address:   'portfolio-manager',
            trader_address: signal_id,
            allocation_pct,
            platform:       signal.platform,
            reasoning,
            is_active:      allocation_pct > 0,
            updated_at:     new Date().toISOString(),
          }, {
            onConflict: 'user_address,trader_address',
          });

        if (error) throw new Error(`update_allocation: ${error.message}`);

        console.log(`[PortfolioManager] ${allocation_pct > 0 ? 'Allocated' : 'Closed'} ${allocation_pct}% -> ${signal.market_title} (${signal.direction})`);
        return {
          updated: true,
          signal_id,
          market: signal.market_title,
          direction: signal.direction,
          allocation_pct,
        };
      },
    },

    // ── query_advisor ────────────────────────────────────────────────────────
    {
      definition: {
        name: 'query_advisor',
        description:
          'Asks the Intelligence Advisor a question about market conditions, signal correlations, ' +
          'or risk assessment. The Advisor has access to all signals and market data. ' +
          'Use this before making allocation decisions for better context.',
        input_schema: {
          type: 'object' as const,
          properties: {
            question: {
              type: 'string',
              description: 'Question for the Intelligence Advisor.',
            },
          },
          required: ['question'],
        },
      },

      async execute(input) {
        const question = input.question as string;
        console.log(`[PortfolioManager] Querying advisor: "${question.slice(0, 80)}..."`);

        const answer = await pm.queryAdvisor(question);
        return { question, answer };
      },
    },

    // ── trigger_trader ───────────────────────────────────────────────────────
    {
      definition: {
        name: 'trigger_trader',
        description:
          'Triggers the Autonomous Trader to evaluate and potentially execute a position ' +
          'on a specific signal. The Trader will run its own risk checks and decide ' +
          'whether to act. Use this after making an allocation decision to execute it.',
        input_schema: {
          type: 'object' as const,
          properties: {
            signal_id: {
              type: 'string',
              description: 'Signal ID to send to the Autonomous Trader.',
            },
            action: {
              type: 'string',
              enum: ['open', 'increase', 'reduce', 'close'],
              description: 'Suggested action for the Trader.',
            },
          },
          required: ['signal_id', 'action'],
        },
      },

      async execute(input) {
        const { signal_id, action } = input as { signal_id: string; action: string };
        console.log(`[PortfolioManager] Triggering trader: ${action} on signal ${signal_id}`);

        const result = await pm.triggerTrader(signal_id);
        return { triggered: true, signal_id, action, result };
      },
    },

    // ── get_portfolio_summary ────────────────────────────────────────────────
    {
      definition: {
        name: 'get_portfolio_summary',
        description:
          'Returns aggregate portfolio stats: total signals tracked, active allocations, ' +
          'direction distribution, and recent performance. Quick overview before detailed analysis.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute() {
        const { count: activeSignals } = await db
          .from('agent_signals')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'active');

        const { data: allocations } = await db
          .from('agent_allocations')
          .select('allocation_pct, platform, reasoning')
          .eq('user_address', 'portfolio-manager')
          .eq('is_active', true);

        const totalAlloc = (allocations ?? []).reduce((s, a) => s + a.allocation_pct, 0);

        const { count: openPositions } = await db
          .from('agent_positions')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'open');

        return {
          active_signals: activeSignals ?? 0,
          active_allocations: (allocations ?? []).length,
          total_allocated_pct: totalAlloc,
          unallocated_pct: Math.max(0, 100 - totalAlloc),
          open_positions: openPositions ?? 0,
          platforms: [...new Set((allocations ?? []).map(a => a.platform))],
        };
      },
    },
  ];
}
