// ============================================================================
// Autonomous Trader — Tool Definitions
//
// Six tools Claude can call each decision cycle. All protocol-specific chain
// operations are delegated to the injected ProtocolAdapter. DB writes
// (position recording, status updates) remain here.
//
//   read_signals        Latest Market Scout signals (macro context)
//   get_market_data     Current round state via adapter
//   get_balance         Agent wallet balance + daily P&L via adapter
//   place_bet           Execute or simulate a bet via adapter
//   monitor_positions   Check open positions for resolution via adapter
//   claim_winnings      Claim winnings via adapter
// ============================================================================

import type { Tool } from '../../core/types';
import type { ProtocolAdapter } from '../../adapters/protocol/index';
import { db } from '../../lib/supabase';
import { loadRiskLimits, checkRiskLimits, sizeBet } from './risk';
import { commitTradeIntent } from './onchain';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';

export function buildTools(adapter: ProtocolAdapter): Tool[] {
  return [

    // ── read_signals ─────────────────────────────────────────────────────────
    {
      definition: {
        name: 'read_signals',
        description:
          'Reads the latest active Market Scout signals from the database. ' +
          'Use these as macro context when deciding direction. ' +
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
          `Gets current ${adapter.platform} market data. ` +
          'Returns: market ID, seconds until betting closes, pool split ' +
          'and percentages, total pool size, and whether the betting window is open.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute(_input) {
        const market = await adapter.getMarketData();
        return {
          market_id:       market.marketId,
          betting_open:    market.bettingOpen,
          seconds_to_lock: market.secondsToClose,
          yes_pct:         market.poolSplit.yes,
          no_pct:          market.poolSplit.no,
          total_pool:      market.totalPool,
          currency:        market.currency,
          // Contrarian note: if 70%+ is on one side, the minority side pays more.
          crowd_direction: market.poolSplit.yes > market.poolSplit.no ? 'YES/BULL' : 'NO/BEAR',
          minority_side:   market.poolSplit.yes > market.poolSplit.no ? 'NO/BEAR' : 'YES/BULL',
        };
      },
    },

    // ── get_balance ───────────────────────────────────────────────────────────
    {
      definition: {
        name: 'get_balance',
        description:
          `Returns the agent wallet's current ${adapter.currency} balance and today's P&L. ` +
          'Always call this first to verify risk limits before deciding to bet.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute(_input) {
        const balanceBnb = await adapter.getBalance();

        const todayStart = new Date();
        todayStart.setUTCHours(0, 0, 0, 0);

        const { data: todayPositions } = await db
          .from('agent_positions')
          .select('pnl')
          .eq('agent_wallet', adapter.agentAddress)
          .eq('platform', adapter.platform)
          .in('status', ['won', 'lost', 'claimed'])
          .gte('resolved_at', todayStart.toISOString());

        const dailyPnl = (todayPositions ?? []).reduce(
          (sum, p) => sum + (p.pnl ?? 0),
          0
        );

        const limits = loadRiskLimits();
        return {
          address:        adapter.agentAddress,
          balance:        balanceBnb,
          currency:       adapter.currency,
          daily_pnl:      parseFloat(dailyPnl.toFixed(6)),
          testnet_mode: IS_SIMULATION,
          risk_limits: {
            max_bet:               limits.maxBetBnb,
            daily_loss_cap:        limits.dailyLossCapBnb,
            min_balance_floor:     limits.minBalanceFloorBnb,
            max_open_positions:    limits.maxOpenPositions,
          },
        };
      },
    },

    // ── place_bet ─────────────────────────────────────────────────────────────
    {
      definition: {
        name: 'place_bet',
        description:
          `Places a bet on the current ${adapter.platform} market. ` +
          `In testnet mode, positions are tracked against real market outcomes. ` +
          `On-chain execution uses MockPredictionMarket on Sepolia. Risk limits enforced regardless.`,
        input_schema: {
          type: 'object' as const,
          properties: {
            direction: {
              type: 'string',
              enum: ['BULL', 'BEAR', 'YES', 'NO'],
              description: 'Which side to bet on.',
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
          direction: 'BULL' | 'BEAR' | 'YES' | 'NO';
          confidence: number;
          reasoning: string;
        };

        const [balanceBnb, market] = await Promise.all([
          adapter.getBalance(),
          adapter.getMarketData(),
        ]);
        const limits = loadRiskLimits();

        // ── Hard risk checks ────────────────────────────────────────────────
        const riskCheck = await checkRiskLimits(
          balanceBnb,
          market.secondsToClose,
          limits,
          adapter.agentAddress,
          adapter.platform,
        );
        if (!riskCheck.canBet) {
          console.log(`[Trader] ┌─ Decision: SKIP ─────────────────────────────`);
          console.log(`[Trader] │ Direction: ${direction} | Confidence: ${(confidence * 100).toFixed(0)}%`);
          console.log(`[Trader] │ Balance: ${balanceBnb.toFixed(4)} ${adapter.currency}`);
          console.log(`[Trader] │ Risk check: FAIL — ${riskCheck.reason}`);
          console.log(`[Trader] └──────────────────────────────────────────────`);
          return { placed: false, reason: riskCheck.reason };
        }

        // ── Size the bet ─────────────────────────────────────────────────────
        const betAmount = sizeBet(confidence, balanceBnb, limits);

        // ── Execute via adapter ──────────────────────────────────────────────
        const result = await adapter.placeBet({ direction, amount: betAmount, confidence, reasoning });
        if (!result.placed) {
          return { placed: false, reason: result.reason };
        }

        // ── Record position in DB ────────────────────────────────────────────
        const marketId = `${adapter.platform}-${market.marketId}`;
        const { data, error } = await db
          .from('agent_positions')
          .insert({
            agent_wallet:    adapter.agentAddress,
            platform:        adapter.platform,
            market_id:       marketId,
            market_title:    `${adapter.platform} Round #${market.marketId}`,
            direction,
            amount:          betAmount,
            currency:        adapter.currency,
            tx_hash:         result.txHash ?? null,
            odds_at_entry:   (direction === 'BULL' || direction === 'YES')
              ? market.poolSplit.yes / 100
              : market.poolSplit.no / 100,
            status:          'open',
            is_simulation:   IS_SIMULATION,
          })
          .select('id')
          .single();

        if (error) throw new Error(`Failed to record position: ${error.message}`);

        console.log(`[Trader] ┌─ Decision: EXECUTE ────────────────────────────`);
        console.log(`[Trader] │ Market: ${marketId}`);
        console.log(`[Trader] │ Direction: ${direction} | Confidence: ${(confidence * 100).toFixed(0)}%`);
        console.log(`[Trader] │ Bet size: ${betAmount} ${adapter.currency}`);
        console.log(`[Trader] │ Balance: ${balanceBnb.toFixed(4)} ${adapter.currency}`);
        console.log(`[Trader] │ Risk check: PASS`);
        console.log(`[Trader] │ Mode: ${IS_SIMULATION ? 'TESTNET' : 'LIVE'}`);
        if (result.txHash) {
          console.log(`[Trader] │ Bet TX: ${result.txHash}`);
        }

        // Commit trade intent on-chain (non-blocking)
        const intentTxHash = await commitTradeIntent({
          positionDbId: data?.id,
          platform: adapter.platform,
          marketId: market.marketId,
          direction,
          confidence,
          amount: betAmount,
          currency: adapter.currency,
          reasoning,
        }).catch(err => {
          console.warn(`[Trader] On-chain intent commitment failed (non-fatal):`, err);
          return null;
        });

        if (intentTxHash) {
          console.log(`[Trader] │ Intent TX: ${intentTxHash}`);
        }
        console.log(`[Trader] │ Reasoning: ${reasoning.slice(0, 80)}`);
        console.log(`[Trader] └──────────────────────────────────────────────`);

        return {
          placed:      true,
          simulation:  IS_SIMULATION,
          position_id: data?.id,
          market_id:   marketId,
          direction,
          amount:      betAmount,
          currency:    adapter.currency,
          tx_hash:     result.txHash ?? null,
          intent_tx_hash: intentTxHash,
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
          'Returns a list of position IDs now eligible for claiming.',
        input_schema: {
          type: 'object' as const,
          properties: {},
          required: [],
        },
      },

      async execute(_input) {
        const { data: openPositions, error } = await db
          .from('agent_positions')
          .select('id, market_id, direction, amount')
          .eq('agent_wallet', adapter.agentAddress)
          .eq('platform', adapter.platform)
          .eq('status', 'open');

        if (error) throw new Error(`monitor_positions query failed: ${error.message}`);
        if (!openPositions?.length) return { open: 0, resolved: [], claimable: [] };

        // Extract protocol-specific position IDs (e.g. epoch numbers for PancakeSwap)
        const positionIds = openPositions.map(p =>
          p.market_id.replace(`${adapter.platform}-`, '')
        );

        // Delegate resolution check to adapter
        const resolved = await adapter.monitorPositions(positionIds);

        const claimable: string[] = [];

        for (const res of resolved) {
          const marketId = `${adapter.platform}-${res.positionId}`;

          await db
            .from('agent_positions')
            .update({
              status:      res.outcome,
              pnl:         res.pnl,
              resolved_at: new Date().toISOString(),
            })
            .eq('agent_wallet', adapter.agentAddress)
            .eq('market_id', marketId)
            .eq('status', 'open');

          if (res.claimable) claimable.push(res.positionId);
        }

        return {
          open:      openPositions.length - resolved.length,
          resolved:  resolved.length,
          claimable,
        };
      },
    },

    // ── claim_winnings ────────────────────────────────────────────────────────
    {
      definition: {
        name: 'claim_winnings',
        description:
          'Claims winnings from resolved winning positions. ' +
          'Pass the position IDs returned by monitor_positions. ' +
          'In testnet mode, marks positions as claimed without sending a tx.',
        input_schema: {
          type: 'object' as const,
          properties: {
            position_ids: {
              type: 'array',
              items: { type: 'string' },
              description: 'Position IDs to claim (as strings from monitor_positions).',
            },
          },
          required: ['position_ids'],
        },
      },

      async execute(input) {
        const positionIds = input.position_ids as string[];
        if (!positionIds.length) return { claimed: 0 };

        // Delegate chain claim to adapter
        const txHash = await adapter.claimWinnings(positionIds);

        // Mark positions as claimed in DB
        const marketIds = positionIds.map(id => `${adapter.platform}-${id}`);
        await db
          .from('agent_positions')
          .update({ status: 'claimed', claimed_at: new Date().toISOString() })
          .eq('agent_wallet', adapter.agentAddress)
          .in('market_id', marketIds)
          .eq('status', 'won');

        console.log(
          `[Trader] ${IS_SIMULATION ? '[TESTNET] ' : ''}Claimed ${positionIds.length} position(s)` +
          `${txHash ? ` tx: ${txHash}` : ''}`
        );

        return { claimed: positionIds.length, tx_hash: txHash, testnet: IS_SIMULATION };
      },
    },
  ];
}
