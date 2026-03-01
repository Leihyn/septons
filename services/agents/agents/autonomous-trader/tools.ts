// ============================================================================
// Autonomous Trader — Tool Definitions
//
// Six tools Claude can call each decision cycle:
//   read_signals        Latest Market Scout signals (macro context)
//   get_market_data     Current PancakeSwap round state
//   get_balance         Agent wallet balance + daily P&L
//   place_bet           Execute BULL/BEAR bet (real or simulation)
//   monitor_positions   Check open positions for resolution
//   claim_winnings      Claim from resolved winning positions
// ============================================================================

import type { Tool } from '../../core/types';
import { db } from '../../lib/supabase';
import {
  getCurrentEpoch,
  getRoundInfo,
  getWalletBalance,
  getAgentAddress,
  placeBullBet,
  placeBearBet,
  claimEpochs,
  isClaimable,
} from './chain';
import { loadRiskLimits, checkRiskLimits, sizeBet } from './risk';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';

export function buildTools(): Tool[] {
  return [

    // ── read_signals ─────────────────────────────────────────────────────────
    {
      definition: {
        name: 'read_signals',
        description:
          'Reads the latest active Market Scout signals from the database. ' +
          'Use these as macro context when deciding BULL vs BEAR direction. ' +
          'Signals with high confidence on crypto-related markets are especially relevant.',
        input_schema: {
          type: 'object' as const,
          properties: {
            limit: {
              type: 'number',
              description: 'Max signals to return (default 10).',
            },
          },
          required: [],
        },
      },

      async execute(input) {
        const limit = Math.min(20, Number(input.limit ?? 10));
        const { data, error } = await db
          .from('agent_signals')
          .select('id, platform, market_id, market_title, direction, confidence, reasoning, created_at')
          .eq('status', 'active')
          .order('confidence', { ascending: false })
          .limit(limit);

        if (error) throw new Error(`read_signals failed: ${error.message}`);
        return data ?? [];
      },
    },

    // ── get_market_data ───────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_market_data',
        description:
          'Gets current PancakeSwap Prediction round data. ' +
          'Returns: current epoch, seconds until betting locks, bull/bear pool sizes ' +
          'and percentages, and whether the betting window is currently open.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute(_input) {
        const epoch = await getCurrentEpoch();
        const round = await getRoundInfo(epoch);
        return {
          current_epoch:   epoch.toString(),
          betting_open:    round.bettingOpen,
          seconds_to_lock: round.secondsToLock,
          bull_pct:        round.bullPct,
          bear_pct:        round.bearPct,
          total_pool_bnb:  round.totalBnb,
          // Contrarian note: pct tells you what the crowd thinks.
          // If 70% is on BULL, payoff for BEAR wins is ~2.3x.
          crowd_direction: round.bullPct > round.bearPct ? 'BULL' : 'BEAR',
          minority_side:   round.bullPct > round.bearPct ? 'BEAR' : 'BULL',
        };
      },
    },

    // ── get_balance ───────────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_balance',
        description:
          'Returns the agent wallet\'s current BNB balance and today\'s P&L. ' +
          'Always call this first to verify risk limits before deciding to bet.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute(_input) {
        const address = getAgentAddress();
        const balanceBnb = await getWalletBalance(address);

        // Today's P&L from resolved positions
        const todayStart = new Date();
        todayStart.setUTCHours(0, 0, 0, 0);

        const { data: todayPositions } = await db
          .from('agent_positions')
          .select('pnl')
          .eq('agent_wallet', address)
          .in('status', ['won', 'lost', 'claimed'])
          .gte('resolved_at', todayStart.toISOString());

        const dailyPnl = (todayPositions ?? []).reduce(
          (sum, p) => sum + (p.pnl ?? 0),
          0
        );

        const limits = loadRiskLimits();
        return {
          address,
          balance_bnb:    balanceBnb,
          daily_pnl_bnb:  parseFloat(dailyPnl.toFixed(6)),
          simulation_mode: IS_SIMULATION,
          risk_limits: {
            max_bet_bnb:          limits.maxBetBnb,
            daily_loss_cap_bnb:   limits.dailyLossCapBnb,
            min_balance_floor_bnb: limits.minBalanceFloorBnb,
            max_open_positions:   limits.maxOpenPositions,
          },
        };
      },
    },

    // ── place_bet ─────────────────────────────────────────────────────────────
    {
      definition: {
        name: 'place_bet',
        description:
          'Places a BULL or BEAR bet on the current PancakeSwap round. ' +
          'In simulation mode (default) no transaction is sent — position is ' +
          'recorded with is_simulation=true. In live mode a real BSC transaction ' +
          'is submitted. Risk limits are enforced in code regardless of mode.',
        input_schema: {
          type: 'object' as const,
          properties: {
            direction: {
              type: 'string',
              enum: ['BULL', 'BEAR'],
              description: 'BULL = price goes up, BEAR = price goes down.',
            },
            confidence: {
              type: 'number',
              description: 'Your confidence in this bet (0.65–1.0). Used for bet sizing.',
            },
            reasoning: {
              type: 'string',
              description: 'Brief explanation of the decision (1–2 sentences).',
            },
          },
          required: ['direction', 'confidence', 'reasoning'],
        },
      },

      async execute(input) {
        const { direction, confidence, reasoning } = input as {
          direction: 'BULL' | 'BEAR';
          confidence: number;
          reasoning: string;
        };

        const agentAddress = getAgentAddress();
        const balanceBnb   = await getWalletBalance(agentAddress);
        const epoch        = await getCurrentEpoch();
        const round        = await getRoundInfo(epoch);
        const limits       = loadRiskLimits();

        // ── Hard risk checks ────────────────────────────────────────────────
        const riskCheck = await checkRiskLimits(balanceBnb, round.secondsToLock, limits);
        if (!riskCheck.canBet) {
          return { placed: false, reason: riskCheck.reason };
        }

        // ── Size the bet ─────────────────────────────────────────────────────
        const betAmountBnb = sizeBet(confidence, balanceBnb, limits);

        let txHash: string | null = null;
        let positionStatus: 'open' = 'open';

        // ── Execute ──────────────────────────────────────────────────────────
        if (!IS_SIMULATION) {
          txHash = direction === 'BULL'
            ? await placeBullBet(epoch, betAmountBnb)
            : await placeBearBet(epoch, betAmountBnb);
        }

        // ── Record position ──────────────────────────────────────────────────
        const marketId = `pancakeswap-${epoch.toString()}`;
        const { data, error } = await db
          .from('agent_positions')
          .insert({
            agent_wallet:    agentAddress,
            platform:        'pancakeswap',
            market_id:       marketId,
            market_title:    `BNB/USD Round #${epoch}`,
            direction,
            amount:          betAmountBnb,
            currency:        'BNB',
            tx_hash:         txHash,
            odds_at_entry:   direction === 'BULL' ? round.bullPct / 100 : round.bearPct / 100,
            potential_payout: betAmountBnb * (direction === 'BULL'
              ? (round.totalBnb / Math.max(0.001, Number((round.bullAmount)) / 1e18))
              : (round.totalBnb / Math.max(0.001, Number((round.bearAmount)) / 1e18))),
            status:          positionStatus,
            is_simulation:   IS_SIMULATION,
          })
          .select('id')
          .single();

        if (error) throw new Error(`Failed to record position: ${error.message}`);

        // ── Update agent stats ───────────────────────────────────────────────
        await db.rpc('increment_agent_bets', { agent: agentAddress }).maybeSingle();

        console.log(
          `[Trader] ${IS_SIMULATION ? '[SIM] ' : ''}${direction} ` +
          `${betAmountBnb} BNB on epoch ${epoch} | ${reasoning}`
        );

        return {
          placed:         true,
          simulation:     IS_SIMULATION,
          position_id:    data?.id,
          epoch:          epoch.toString(),
          direction,
          amount_bnb:     betAmountBnb,
          tx_hash:        txHash,
        };
      },
    },

    // ── monitor_positions ─────────────────────────────────────────────────────
    {
      definition: {
        name: 'monitor_positions',
        description:
          'Checks all open positions to see if their rounds have resolved. ' +
          'Updates won/lost status in the database. ' +
          'Returns a list of positions now eligible for claiming.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute(_input) {
        const agentAddress = getAgentAddress();

        const { data: openPositions, error } = await db
          .from('agent_positions')
          .select('id, market_id, direction, amount')
          .eq('agent_wallet', agentAddress)
          .eq('platform', 'pancakeswap')
          .eq('status', 'open');

        if (error) throw new Error(`monitor_positions query failed: ${error.message}`);
        if (!openPositions?.length) return { open: 0, resolved: [], claimable: [] };

        const resolved: string[] = [];
        const claimable: string[] = [];

        for (const pos of openPositions) {
          // market_id = 'pancakeswap-{epoch}'
          const epochStr = pos.market_id.replace('pancakeswap-', '');
          const epoch = BigInt(epochStr);

          const round = await getRoundInfo(epoch).catch(() => null);
          if (!round?.oracleCalled) continue; // not resolved yet

          // Determine outcome
          const priceMoved = round.closePrice - round.lockPrice;
          const won =
            (pos.direction === 'BULL' && priceMoved > 0n) ||
            (pos.direction === 'BEAR' && priceMoved < 0n);

          // Calculate P&L
          let pnl = -pos.amount; // assume loss
          if (won) {
            const totalBnb = parseFloat((round.totalAmount / BigInt(1e18 - 1)).toString()) / 1e9;
            const sideBnb = pos.direction === 'BULL'
              ? parseFloat((round.bullAmount / BigInt(1e18 - 1)).toString()) / 1e9
              : parseFloat((round.bearAmount / BigInt(1e18 - 1)).toString()) / 1e9;
            const multiplier = sideBnb > 0 ? totalBnb / sideBnb : 1;
            pnl = pos.amount * multiplier * 0.97 - pos.amount; // 3% house fee
          }

          await db.from('agent_positions').update({
            status:      won ? 'won' : 'lost',
            pnl:         parseFloat(pnl.toFixed(6)),
            resolved_at: new Date().toISOString(),
          }).eq('id', pos.id);

          resolved.push(pos.id);
          if (won) claimable.push(epochStr);
        }

        return {
          open:      openPositions.length - resolved.length,
          resolved:  resolved.length,
          claimable: claimable,
        };
      },
    },

    // ── claim_winnings ────────────────────────────────────────────────────────
    {
      definition: {
        name: 'claim_winnings',
        description:
          'Claims winnings from resolved winning positions. ' +
          'Pass the epoch numbers returned by monitor_positions. ' +
          'In simulation mode, marks positions as claimed without sending a tx.',
        input_schema: {
          type: 'object' as const,
          properties: {
            epochs: {
              type: 'array',
              items: { type: 'string' },
              description: 'Array of epoch numbers to claim (as strings).',
            },
          },
          required: ['epochs'],
        },
      },

      async execute(input) {
        const epochStrs = input.epochs as string[];
        if (!epochStrs.length) return { claimed: 0 };

        const agentAddress = getAgentAddress();
        const epochs = epochStrs.map(e => BigInt(e));

        let txHash: string | null = null;

        if (!IS_SIMULATION) {
          // Verify at least one is actually claimable before spending gas
          const checks = await Promise.all(epochs.map(e => isClaimable(e, agentAddress)));
          const actuallyClaimable = epochs.filter((_, i) => checks[i]);
          if (!actuallyClaimable.length) return { claimed: 0, reason: 'Nothing claimable on-chain' };
          txHash = await claimEpochs(actuallyClaimable);
        }

        // Mark positions as claimed
        await db
          .from('agent_positions')
          .update({ status: 'claimed', claimed_at: new Date().toISOString() })
          .eq('agent_wallet', agentAddress)
          .in('market_id', epochStrs.map(e => `pancakeswap-${e}`))
          .eq('status', 'won');

        console.log(`[Trader] ${IS_SIMULATION ? '[SIM] ' : ''}Claimed ${epochStrs.length} epoch(s)${txHash ? ` tx: ${txHash}` : ''}`);

        return { claimed: epochStrs.length, tx_hash: txHash, simulation: IS_SIMULATION };
      },
    },
  ];
}
