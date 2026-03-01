// ============================================================================
// Intelligence Advisor — Tool Definitions
//
// Four tools that assemble personalized context for a user:
//   get_user_stats              Full performance breakdown across all platforms
//   explain_score               Detailed SeptonScore breakdown + improvement plan
//   get_market_recommendations  Active AI signals matched to user's strong platforms
//   get_leaderboard_context     User's rank, gap to next tier, top-trader comparison
// ============================================================================

import type { Tool } from '../../core/types';
import { db } from '../../lib/supabase';

// Wilson score formula (95% confidence, z = 1.96)
// This is what SeptonScore is derived from — approximation for explanation purposes.
function wilsonScore(wins: number, total: number): number {
  if (total === 0) return 0;
  const z    = 1.96;
  const pHat = wins / total;
  const z2   = z * z;
  return (pHat + z2 / (2 * total)) / (1 + z2 / total);
}

export function buildTools(): Tool[] {
  return [

    // ── get_user_stats ────────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_user_stats',
        description:
          'Fetches a user\'s full prediction market performance: SeptonScore, ' +
          'win rate, total bets, volume, and a per-platform breakdown. ' +
          'Use this for general "how am I doing?" questions.',
        input_schema: {
          type: 'object' as const,
          properties: {
            address: {
              type: 'string',
              description: 'User wallet address.',
            },
          },
          required: ['address'],
        },
      },

      async execute(input) {
        const address = (input.address as string).toLowerCase();

        // Join through users table to map wallet_address → platform stats
        const { data, error } = await db
          .from('user_platform_stats')
          .select(`
            score, total_bets, wins, losses, win_rate, volume,
            last_updated, platform_id,
            users!inner(wallet_address, username)
          `)
          .eq('users.wallet_address', address);

        if (error) throw new Error(`get_user_stats: ${error.message}`);
        if (!data?.length) return { error: 'User not found or no bets recorded', address };

        const user = (data[0].users as unknown as { wallet_address: string; username?: string });

        // Aggregate across platforms
        const total_bets  = data.reduce((s, r) => s + r.total_bets, 0);
        const total_wins  = data.reduce((s, r) => s + r.wins, 0);
        const total_vol   = data.reduce((s, r) => s + Number(r.volume), 0);
        const best_score  = Math.max(...data.map(r => r.score));
        const overall_wr  = total_bets > 0 ? total_wins / total_bets : 0;

        // Per-platform breakdown
        const platforms = data.map(r => ({
          platform_id:    r.platform_id,
          score:          r.score,
          total_bets:     r.total_bets,
          wins:           r.wins,
          win_rate:       r.win_rate,
          volume:         Number(r.volume),
          last_updated:   r.last_updated,
        })).sort((a, b) => b.score - a.score);

        const best_platform    = platforms[0];
        const worst_platform   = platforms.length > 1 ? platforms[platforms.length - 1] : null;
        const active_platforms = data.length;

        // Recency: last activity across any platform
        const last_active = data.reduce((latest, r) =>
          r.last_updated > latest ? r.last_updated : latest, data[0].last_updated
        );
        const days_since_active = Math.round(
          (Date.now() - new Date(last_active).getTime()) / (1000 * 60 * 60 * 24)
        );

        console.log(`[IntelligenceAdvisor] get_user_stats → ${address} (${total_bets} bets, score ${best_score})`);
        return {
          address,
          username:            user.username ?? null,
          septon_score:        best_score,
          overall_win_rate:    parseFloat(overall_wr.toFixed(4)),
          total_bets,
          total_wins,
          total_volume:        parseFloat(total_vol.toFixed(4)),
          active_platforms,
          days_since_last_bet: days_since_active,
          best_platform: {
            platform_id: best_platform.platform_id,
            score:       best_platform.score,
            win_rate:    best_platform.win_rate,
            total_bets:  best_platform.total_bets,
          },
          weakest_platform: worst_platform
            ? {
                platform_id: worst_platform.platform_id,
                score:       worst_platform.score,
                win_rate:    worst_platform.win_rate,
                total_bets:  worst_platform.total_bets,
              }
            : null,
          platforms,
        };
      },
    },

    // ── explain_score ─────────────────────────────────────────────────────────
    {
      definition: {
        name: 'explain_score',
        description:
          'Gives a detailed breakdown of why a user\'s SeptonScore is at its current level. ' +
          'Includes the Wilson confidence interval calculation, the specific inputs driving the score, ' +
          'and a concrete improvement roadmap (what they need to do to increase it).',
        input_schema: {
          type: 'object' as const,
          properties: {
            address: {
              type: 'string',
              description: 'User wallet address.',
            },
          },
          required: ['address'],
        },
      },

      async execute(input) {
        const address = (input.address as string).toLowerCase();

        const { data, error } = await db
          .from('user_platform_stats')
          .select(`
            score, total_bets, wins, losses, win_rate, volume,
            platform_id, last_updated,
            users!inner(wallet_address, username)
          `)
          .eq('users.wallet_address', address);

        if (error) throw new Error(`explain_score: ${error.message}`);
        if (!data?.length) return { error: 'No stats found for this address', address };

        const total_bets = data.reduce((s, r) => s + r.total_bets, 0);
        const total_wins = data.reduce((s, r) => s + r.wins, 0);
        const best_score = Math.max(...data.map(r => r.score));

        const current_wr  = total_bets > 0 ? total_wins / total_bets : 0;
        const current_ws  = wilsonScore(total_wins, total_bets);

        // Hypothetical: what would score look like with improvements?
        const wr_target   = Math.min(1, current_wr + 0.05); // +5% win rate
        const more_bets   = total_bets + 20;                  // +20 more bets at same win rate
        const more_wins   = Math.round(total_wins + 20 * current_wr);

        const ws_more_bets   = wilsonScore(more_wins, more_bets);
        const ws_better_wr   = wilsonScore(
          Math.round(total_bets * wr_target),
          total_bets
        );

        // What's dragging the score?
        const issues: string[] = [];
        if (total_bets < 20)     issues.push(`Low sample size (${total_bets} bets) — Wilson score has wide confidence interval`);
        if (current_wr < 0.52)   issues.push(`Win rate ${(current_wr * 100).toFixed(1)}% is below the 52% breakeven threshold`);
        if (data.length < 2)     issues.push('Only active on one platform — multi-platform diversity would boost score');
        if (best_score > 500 && current_wr < 0.55) issues.push('Score plateau — need higher win rate to reach next tier');

        const strengths: string[] = [];
        if (total_bets >= 50)    strengths.push(`Strong sample size (${total_bets} bets) gives statistical credibility`);
        if (current_wr >= 0.60)  strengths.push(`Win rate ${(current_wr * 100).toFixed(1)}% is strong — above typical top-quartile threshold`);
        if (data.length >= 3)    strengths.push(`Active on ${data.length} platforms — diversity multiplier applied`);

        console.log(`[IntelligenceAdvisor] explain_score → ${address} (score ${best_score}, WR ${(current_wr*100).toFixed(1)}%)`);
        return {
          address,
          current_score:    best_score,
          formula:          'SeptonScore = Wilson(wins, total_bets) × volume_multiplier × platform_diversity_bonus',
          inputs: {
            total_bets,
            total_wins,
            win_rate:        parseFloat((current_wr * 100).toFixed(2)) + '%',
            wilson_score:    parseFloat(current_ws.toFixed(4)),
            platform_count:  data.length,
          },
          score_drivers: {
            top_factor:    total_bets < 30 ? 'sample_size' : current_wr < 0.55 ? 'win_rate' : 'volume',
            issues,
            strengths,
          },
          improvement_scenarios: {
            if_20_more_bets_same_wr: {
              description: `+20 more bets at ${(current_wr * 100).toFixed(1)}% win rate`,
              estimated_wilson_delta: parseFloat((ws_more_bets - current_ws).toFixed(4)),
              note: 'Higher sample size tightens the confidence interval',
            },
            if_wr_plus_5pct: {
              description: `Same bet count, +5% win rate → ${(wr_target * 100).toFixed(1)}%`,
              estimated_wilson_delta: parseFloat((ws_better_wr - current_ws).toFixed(4)),
              note: 'Win rate improvement has more impact the higher your bet count',
            },
          },
          next_milestone: best_score < 200
            ? { target: 200, what_it_means: 'Eligible for leaderboard discovery by Portfolio Manager' }
            : best_score < 500
            ? { target: 500, what_it_means: 'Top-tier trader — copy-trading allocation eligible' }
            : { target: 900, what_it_means: 'Elite tier — maximum quality_score in Portfolio Manager evaluations' },
          per_platform: data.map(r => ({
            platform_id: r.platform_id,
            score:       r.score,
            win_rate:    r.win_rate,
            total_bets:  r.total_bets,
          })),
        };
      },
    },

    // ── get_market_recommendations ────────────────────────────────────────────
    {
      definition: {
        name: 'get_market_recommendations',
        description:
          'Returns active AI market signals matched to platforms where the user has historically performed best. ' +
          'Includes confidence, direction, reasoning, and why this market suits this user\'s profile.',
        input_schema: {
          type: 'object' as const,
          properties: {
            address: {
              type: 'string',
              description: 'User wallet address.',
            },
            limit: {
              type: 'number',
              description: 'Max signals to return (default 5).',
            },
          },
          required: ['address'],
        },
      },

      async execute(input) {
        const address = (input.address as string).toLowerCase();
        const limit   = Math.min(10, Number(input.limit ?? 5));

        // Get user's platform performance
        const { data: statsData } = await db
          .from('user_platform_stats')
          .select(`
            score, total_bets, wins, win_rate, platform_id,
            users!inner(wallet_address)
          `)
          .eq('users.wallet_address', address)
          .gte('total_bets', 3);

        // Determine user's strong platforms by win_rate (min 3 bets)
        const strongPlatformIds = (statsData ?? [])
          .filter(r => r.win_rate >= 0.50)
          .sort((a, b) => b.win_rate - a.win_rate)
          .map(r => r.platform_id);
        const strongPlatforms = new Set(strongPlatformIds);

        // Get active signals, prefer signals on user's strong platforms
        const { data: signals, error } = await db
          .from('agent_signals')
          .select('id, platform, market_title, direction, confidence, reasoning, current_odds, volume_usd, closes_at, created_at')
          .eq('status', 'active')
          .gt('expires_at', new Date().toISOString())
          .order('confidence', { ascending: false })
          .limit(20);

        if (error) throw new Error(`get_market_recommendations: ${error.message}`);

        const all_signals = signals ?? [];

        // Split into platform-matched and generic
        const matched   = all_signals.filter(s => strongPlatforms.has(s.platform as unknown as number));
        const unmatched = all_signals.filter(s => !strongPlatforms.has(s.platform as unknown as number));

        // Return matched first, then fill with unmatched up to limit
        const recommendations = [...matched, ...unmatched].slice(0, limit).map(s => ({
          signal_id:       s.id,
          platform:        s.platform,
          market_title:    s.market_title,
          direction:       s.direction,
          confidence:      s.confidence,
          current_odds:    s.current_odds,
          volume_usd:      s.volume_usd,
          closes_at:       s.closes_at,
          reasoning:       s.reasoning,
          matches_profile: strongPlatforms.has(s.platform as unknown as number),
        }));

        const userPlatformStats = (statsData ?? []).map(r => ({
          platform_id: r.platform_id,
          win_rate:    r.win_rate,
          total_bets:  r.total_bets,
        }));

        console.log(`[IntelligenceAdvisor] get_market_recommendations → ${recommendations.length} signals for ${address}`);
        return {
          address,
          strong_platforms:    Array.from(strongPlatforms),
          total_active_signals: all_signals.length,
          recommendations,
          user_platform_summary: userPlatformStats,
        };
      },
    },

    // ── get_leaderboard_context ───────────────────────────────────────────────
    {
      definition: {
        name: 'get_leaderboard_context',
        description:
          'Shows where the user ranks on the Septons leaderboard. ' +
          'Includes their rank, the gap to the trader above them, ' +
          'and a comparison of key metrics (win rate, bet count, volume) ' +
          'versus the top performers.',
        input_schema: {
          type: 'object' as const,
          properties: {
            address: {
              type: 'string',
              description: 'User wallet address.',
            },
          },
          required: ['address'],
        },
      },

      async execute(input) {
        const address = (input.address as string).toLowerCase();

        // Aggregate: best score per user across all platforms
        const { data, error } = await db
          .from('user_platform_stats')
          .select(`
            score, total_bets, wins, win_rate, volume,
            users!inner(wallet_address, username)
          `)
          .gte('total_bets', 1)
          .order('score', { ascending: false })
          .limit(200);

        if (error) throw new Error(`get_leaderboard_context: ${error.message}`);

        // Aggregate per user (take best score across platforms)
        const byAddress = new Map<string, {
          address: string; username?: string;
          score: number; total_bets: number; wins: number;
          win_rate: number; volume: number;
        }>();

        for (const row of data ?? []) {
          const user = row.users as unknown as { wallet_address: string; username?: string };
          const addr = user.wallet_address;
          const existing = byAddress.get(addr);
          if (!existing) {
            byAddress.set(addr, {
              address:    addr,
              username:   user.username ?? undefined,
              score:      row.score,
              total_bets: row.total_bets,
              wins:       row.wins,
              win_rate:   row.win_rate,
              volume:     Number(row.volume),
            });
          } else {
            if (row.score > existing.score) {
              existing.score    = row.score;
              existing.win_rate = row.win_rate;
            }
            existing.total_bets += row.total_bets;
            existing.wins       += row.wins;
            existing.volume     += Number(row.volume);
          }
        }

        const ranked = Array.from(byAddress.values())
          .sort((a, b) => b.score - a.score);

        const userIndex = ranked.findIndex(t => t.address === address);

        if (userIndex === -1) {
          return {
            error: 'User not found on leaderboard (need at least 1 bet)',
            address,
            total_traders: ranked.length,
          };
        }

        const userEntry = ranked[userIndex];
        const rank      = userIndex + 1;
        const top3      = ranked.slice(0, 3);
        const traderAbove = userIndex > 0 ? ranked[userIndex - 1] : null;

        // Percentile
        const percentile = Math.round((1 - userIndex / ranked.length) * 100);

        // Metric gaps vs trader directly above
        const gaps = traderAbove
          ? {
              score_gap:      traderAbove.score - userEntry.score,
              win_rate_gap:   parseFloat(((traderAbove.win_rate - userEntry.win_rate) * 100).toFixed(2)) + '%',
              bet_count_gap:  traderAbove.total_bets - userEntry.total_bets,
            }
          : null;

        console.log(`[IntelligenceAdvisor] get_leaderboard_context → ${address} is rank #${rank} of ${ranked.length}`);
        return {
          address,
          rank,
          total_traders: ranked.length,
          percentile:    percentile + 'th percentile',
          user_stats: {
            septon_score:   userEntry.score,
            win_rate:       parseFloat((userEntry.win_rate * 100).toFixed(2)) + '%',
            total_bets:     userEntry.total_bets,
            total_volume:   parseFloat(userEntry.volume.toFixed(4)),
          },
          trader_above: traderAbove
            ? {
                address:      traderAbove.address,
                username:     traderAbove.username ?? null,
                septon_score: traderAbove.score,
                win_rate:     parseFloat((traderAbove.win_rate * 100).toFixed(2)) + '%',
                total_bets:   traderAbove.total_bets,
              }
            : null,
          gap_to_overtake: gaps,
          top_3_traders: top3.map((t, i) => ({
            rank:         i + 1,
            address:      t.address,
            username:     t.username ?? null,
            septon_score: t.score,
            win_rate:     parseFloat((t.win_rate * 100).toFixed(2)) + '%',
            total_bets:   t.total_bets,
          })),
          insight: rank === 1
            ? 'You are the top ranked trader on Septons.'
            : `You are ${ranked.length - rank} spots from the bottom and ${rank - 1} spots from the top.`,
        };
      },
    },
  ];
}
