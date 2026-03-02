// ============================================================================
// Portfolio Manager — Tool Definitions
//
// Five tools:
//   get_leaderboard          Top traders by SeptonScore with recent stats
//   analyze_trader           Deep quality evaluation of a single trader
//   get_current_portfolio    User's current AI-managed allocations
//   update_allocation        Write/update a recommended allocation
//   remove_allocation        Mark an allocation inactive (drop a trader)
// ============================================================================

import type { Tool } from '../../core/types';
import { db } from '../../lib/supabase';
import { evaluateTrader, computeAllocations, type TraderStats } from './evaluator';

// Vault constraint: max 50% per leader
export const MAX_ALLOCATION_BPS = 5000;

export function buildTools(): Tool[] {
  return [

    // ── get_leaderboard ───────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_leaderboard',
        description:
          'Fetches the top prediction market traders by SeptonScore. ' +
          'Returns address, score, win rate, total bets, recent activity (30 days), ' +
          'platform count, and volume. Use this to identify candidates to follow.',
        input_schema: {
          type: 'object' as const,
          properties: {
            limit: {
              type: 'number',
              description: 'Number of traders to fetch (default 20, max 50).',
            },
            min_score: {
              type: 'number',
              description: 'Minimum SeptonScore filter (default 150).',
            },
          },
          required: [],
        },
      },

      async execute(input) {
        const limit     = Math.min(50, Number(input.limit    ?? 20));
        const min_score = Number(input.min_score ?? 150);

        // Join users + user_platform_stats, aggregate by user
        const { data, error } = await db
          .from('user_platform_stats')
          .select(`
            score,
            total_bets,
            wins,
            win_rate,
            volume,
            last_updated,
            platform_id,
            users!inner(wallet_address, username)
          `)
          .gte('score', min_score)
          .gte('total_bets', 10)
          .order('score', { ascending: false })
          .limit(limit * 3); // over-fetch to account for aggregation

        if (error) throw new Error(`get_leaderboard: ${error.message}`);

        // Aggregate across platforms per user
        type Row = typeof data extends (infer R)[] | null ? R : never;
        const byAddress = new Map<string, {
          address: string; username?: string; best_score: number;
          total_bets: number; wins: number; volume: number;
          platform_ids: Set<number>; last_updated: string;
        }>();

        for (const row of data ?? []) {
          const user = row.users as unknown as { wallet_address: string; username?: string };
          const addr = user.wallet_address;
          const existing = byAddress.get(addr);
          if (!existing) {
            byAddress.set(addr, {
              address: addr,
              username: user.username ?? undefined,
              best_score: row.score,
              total_bets: row.total_bets,
              wins: row.wins,
              volume: Number(row.volume),
              platform_ids: new Set([row.platform_id]),
              last_updated: row.last_updated,
            });
          } else {
            existing.best_score  = Math.max(existing.best_score, row.score);
            existing.total_bets += row.total_bets;
            existing.wins       += row.wins;
            existing.volume     += Number(row.volume);
            existing.platform_ids.add(row.platform_id);
            if (row.last_updated > existing.last_updated) {
              existing.last_updated = row.last_updated;
            }
          }
        }

        const traders = [...byAddress.values()]
          .sort((a, b) => b.best_score - a.best_score)
          .slice(0, limit)
          .map(t => ({
            address:        t.address,
            username:       t.username,
            septon_score:   t.best_score,
            win_rate:       t.total_bets > 0 ? t.wins / t.total_bets : 0,
            total_bets:     t.total_bets,
            wins:           t.wins,
            platform_count: t.platform_ids.size,
            volume_bnb:     t.volume,
            last_updated:   t.last_updated,
          }));

        console.log(`[PortfolioManager] get_leaderboard → ${traders.length} traders`);
        return traders;
      },
    },

    // ── analyze_trader ────────────────────────────────────────────────────────
    {
      definition: {
        name: 'analyze_trader',
        description:
          'Runs a detailed quality evaluation on a single trader. ' +
          'Returns skill_score, activity_score, consistency_score, diversity_score, ' +
          'composite quality_score (0–1), and a recommendation: follow | watch | avoid.',
        input_schema: {
          type: 'object' as const,
          properties: {
            address: {
              type: 'string',
              description: 'Trader wallet address.',
            },
          },
          required: ['address'],
        },
      },

      async execute(input) {
        const address = (input.address as string).toLowerCase();

        // Fetch all platform stats for this trader
        const { data, error } = await db
          .from('user_platform_stats')
          .select(`
            score, total_bets, wins, win_rate, volume,
            last_updated, platform_id,
            users!inner(wallet_address, username)
          `)
          .eq('users.wallet_address', address);

        if (error) throw new Error(`analyze_trader: ${error.message}`);
        if (!data?.length) return { error: 'Trader not found', address };

        const user = (data[0].users as unknown as { wallet_address: string; username?: string });

        // Aggregate across platforms
        const total_bets  = data.reduce((s, r) => s + r.total_bets, 0);
        const total_wins  = data.reduce((s, r) => s + r.wins, 0);
        const best_score  = Math.max(...data.map(r => r.score));
        const volume_bnb  = data.reduce((s, r) => s + Number(r.volume), 0);
        const platform_count = new Set(data.map(r => r.platform_id)).size;

        // Approximate recency: use last_updated timestamp
        const latestUpdate = data.reduce((latest, r) =>
          r.last_updated > latest ? r.last_updated : latest, data[0].last_updated
        );
        const last_bet_days_ago = (Date.now() - new Date(latestUpdate).getTime()) / (1000 * 60 * 60 * 24);

        // No 30-day breakdown in current schema — approximate from overall
        // (Phase 8 can add a proper time-series table)
        const stats: TraderStats = {
          address,
          username:           user.username ?? undefined,
          septon_score:       best_score,
          win_rate:           total_bets > 0 ? total_wins / total_bets : 0,
          total_bets,
          recent_bets:        Math.min(total_bets, Math.round(total_bets * 0.3)), // approx last 30%
          recent_wins:        Math.min(total_wins, Math.round(total_wins * 0.3)),
          platform_count,
          volume_bnb,
          last_bet_days_ago:  Math.round(last_bet_days_ago),
        };

        const quality = evaluateTrader(stats);
        return { stats, quality };
      },
    },

    // ── get_current_portfolio ─────────────────────────────────────────────────
    {
      definition: {
        name: 'get_current_portfolio',
        description:
          'Returns the current AI-managed allocation recommendations for a user. ' +
          'Shows which traders are recommended, at what %, and whether the user ' +
          'has applied the recommendations on-chain.',
        input_schema: {
          type: 'object' as const,
          properties: {
            user_address: {
              type: 'string',
              description: 'The delegating user\'s wallet address.',
            },
          },
          required: ['user_address'],
        },
      },

      async execute(input) {
        const user_address = (input.user_address as string).toLowerCase();

        const { data, error } = await db
          .from('agent_allocations')
          .select('*')
          .eq('user_address', user_address)
          .eq('is_active', true)
          .order('allocation_pct', { ascending: false });

        if (error) throw new Error(`get_current_portfolio: ${error.message}`);

        const allocations = data ?? [];
        const total_pct = allocations.reduce((s, a) => s + a.allocation_pct, 0);

        return {
          user_address,
          positions:   allocations.length,
          total_allocated_pct: total_pct,
          allocations: allocations.map(a => ({
            trader:          a.trader_address,
            allocation_pct:  a.allocation_pct,
            platform:        a.platform,
            performance_score: a.performance_score,
            last_rebalanced: a.last_rebalanced,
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
          'max_bet_amount is in wei (e.g. "50000000000000000" = 0.05 BNB). ' +
          'The recommendation is stored and surfaced to the user for one-click execution.',
        input_schema: {
          type: 'object' as const,
          properties: {
            user_address: {
              type: 'string',
              description: 'Delegating user\'s wallet address.',
            },
            trader_address: {
              type: 'string',
              description: 'Trader to follow.',
            },
            allocation_pct: {
              type: 'number',
              description: 'Percentage of delegated funds to allocate (1–40).',
            },
            max_bet_amount: {
              type: 'string',
              description: 'Max bet per trade in wei.',
            },
            platform: {
              type: 'string',
              description: 'Target platform (optional, null = all).',
            },
            performance_score: {
              type: 'number',
              description: 'Trader quality score used to make this decision.',
            },
          },
          required: ['user_address', 'trader_address', 'allocation_pct'],
        },
      },

      async execute(input) {
        const {
          user_address, trader_address, allocation_pct,
          max_bet_amount, platform, performance_score,
        } = input as {
          user_address: string; trader_address: string; allocation_pct: number;
          max_bet_amount?: string; platform?: string; performance_score?: number;
        };

        if (allocation_pct < 1 || allocation_pct > 40) {
          return { error: 'allocation_pct must be between 1 and 40' };
        }

        const { error } = await db
          .from('agent_allocations')
          .upsert({
            user_address:    user_address.toLowerCase(),
            trader_address:  trader_address.toLowerCase(),
            allocation_pct,
            max_bet_amount:  max_bet_amount ?? '50000000000000000', // 0.05 BNB default
            platform:        platform ?? null,
            performance_score: performance_score ?? null,
            is_active:       true,
            last_rebalanced: new Date().toISOString(),
            updated_at:      new Date().toISOString(),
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
          'Marks a trader allocation as inactive, effectively recommending an unfollow. ' +
          'Used when a trader\'s quality has declined below the threshold.',
        input_schema: {
          type: 'object' as const,
          properties: {
            user_address: {
              type: 'string',
              description: 'Delegating user\'s wallet address.',
            },
            trader_address: {
              type: 'string',
              description: 'Trader to remove.',
            },
            reason: {
              type: 'string',
              description: 'Why this trader is being removed.',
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
