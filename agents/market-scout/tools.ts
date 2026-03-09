// ============================================================================
// Market Scout — Tool Definitions
//
// Three tools:
//   fetch_markets   Pull open markets from configured platforms
//   score_market    Run deterministic scoring on a single market
//   store_signal    Persist a signal to Supabase + emit orchestrator event
// ============================================================================

import type { Tool } from '../../core/types';
import { fetchMarkets, SUPPORTED_PLATFORMS } from './fetchers';
import { scoreMarket } from './scorer';
import { db } from '../../lib/supabase';
import { orchestrator } from '../../core/orchestrator';
import { fetchMatchedHeadlines } from '../../lib/news';
import { commitSignalOnchain } from './onchain';

// Only store_signal — the LLM doesn't need fetch_markets or score_market
// since tick() pre-fetches and pre-scores before calling the LLM.
export function buildLlmTools(): Tool[] {
  const all = buildTools();
  return all.filter(t => t.definition.name === 'store_signal');
}

export function buildTools(): Tool[] {
  return [

    // ── fetch_markets ────────────────────────────────────────────────────────
    {
      definition: {
        name: 'fetch_markets',
        description:
          'Fetches currently open prediction markets from one or more platforms. ' +
          'Returns a list of markets with title, probability, volume, liquidity, and close time. ' +
          `Supported platforms: ${SUPPORTED_PLATFORMS.join(', ')}.`,
        input_schema: {
          type: 'object' as const,
          properties: {
            platforms: {
              type: 'array',
              items: { type: 'string', enum: SUPPORTED_PLATFORMS },
              description: 'Platforms to fetch from. Defaults to all supported platforms.',
            },
            limit_per_platform: {
              type: 'number',
              description: 'Max markets to fetch per platform (default 30, max 50).',
            },
          },
          required: [],
        },
      },

      async execute(input) {
        const platforms = (input.platforms as string[] | undefined) ?? SUPPORTED_PLATFORMS;
        const limit = Math.min(50, Number(input.limit_per_platform ?? 30));
        const markets = await fetchMarkets(platforms, limit);
        console.log(`[MarketScout] fetch_markets → ${markets.length} markets from ${platforms.join(', ')}`);
        return markets;
      },
    },

    // ── score_market ─────────────────────────────────────────────────────────
    {
      definition: {
        name: 'score_market',
        description:
          'Runs deterministic scoring on a market object returned by fetch_markets. ' +
          'Returns liquidity_score, time_score, odds_skew, composite_score, hours_to_close, ' +
          'and is_actionable. Only call store_signal for markets where is_actionable is true.',
        input_schema: {
          type: 'object' as const,
          properties: {
            market: {
              type: 'object',
              description: 'A market object as returned by fetch_markets.',
            },
          },
          required: ['market'],
        },
      },

      async execute(input) {
        const score = scoreMarket(input.market as Parameters<typeof scoreMarket>[0]);
        return score;
      },
    },

    // ── store_signal ─────────────────────────────────────────────────────────
    {
      definition: {
        name: 'store_signal',
        description:
          'Persists a trading signal. Call this for every market where your estimated true ' +
          'price differs from the current market price by 5+ percentage points. ' +
          'Deduplicates automatically — existing signals are updated in place.',
        input_schema: {
          type: 'object' as const,
          properties: {
            platform: {
              type: 'string',
              description: 'Platform identifier, e.g. "polymarket", "kalshi".',
            },
            market_id: {
              type: 'string',
              description: 'The market id from the markets list.',
            },
            market_title: {
              type: 'string',
              description: 'Human-readable market question.',
            },
            direction: {
              type: 'string',
              enum: ['BUY', 'SELL'],
              description: 'BUY if your estimate > market price; SELL if your estimate < market price.',
            },
            outcome: {
              type: 'string',
              description: 'The specific outcome to trade. For binary markets use "YES" or "NO". For multi-outcome markets use the outcome label (e.g. "TRUMP", "Arsenal", "T14.8").',
            },
            current_price: {
              type: 'number',
              description: 'Current market price of this outcome (0.0–1.0). From the probability field.',
            },
            target_price: {
              type: 'number',
              description: 'Your estimated true probability of this outcome (0.0–1.0).',
            },
            confidence: {
              type: 'number',
              description: 'How confident you are in your estimate (0.55–1.0). 0.55 = lean, 0.80 = clear view, 0.95 = near certain.',
            },
            reasoning: {
              type: 'string',
              description: 'Why you estimate this price. Include current_price vs target_price explicitly.',
            },
            closes_at: {
              type: 'string',
              description: 'ISO timestamp when the market resolves.',
            },
          },
          required: ['platform', 'market_id', 'market_title', 'direction', 'outcome', 'current_price', 'target_price', 'confidence', 'reasoning'],
        },
      },

      async execute(input) {
        const {
          platform, market_id, market_title, direction,
          outcome, current_price, target_price,
          confidence, reasoning, closes_at,
        } = input as {
          platform: string; market_id: string; market_title: string;
          direction: 'BUY' | 'SELL';
          outcome: string;
          current_price: number; target_price: number;
          confidence: number; reasoning: string;
          closes_at?: string;
        };

        if (confidence < 0.55) {
          return { skipped: true, reason: `Confidence ${confidence} below 0.55 minimum` };
        }

        const edge = Math.abs(target_price - current_price);
        if (edge < 0.05) {
          return { skipped: true, reason: `Edge ${(edge * 100).toFixed(1)}pp below 5pp minimum` };
        }

        // Check for any existing signal (active OR expired) for this market+outcome
        const { data: existing } = await db
          .from('agent_signals')
          .select('id, confidence, status')
          .eq('platform', platform)
          .eq('market_id', market_id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        // Signal expires in 4 hours OR at market close, whichever is sooner
        const fourHoursOut = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
        const expires_at = closes_at && closes_at < fourHoursOut ? closes_at : fourHoursOut;

        // Fetch matched headlines early so both update and insert paths can use them
        const headlines = await fetchMatchedHeadlines(market_title);
        const headlinesPayload = headlines.length > 0 ? headlines : undefined;

        const payload: Record<string, unknown> = {
          confidence, reasoning, direction,
          outcome, current_price, target_price,
          status: 'active', expires_at,
          ...(headlinesPayload ? { headlines: headlinesPayload } : {}),
        };

        if (existing) {
          const delta = Math.abs(confidence - (existing.confidence as number));
          if ((existing.status as string) === 'active' && delta < 0.05) {
            return { skipped: true, signal_id: existing.id, reason: 'Confidence unchanged' };
          }
          await db.from('agent_signals').update(payload).eq('id', existing.id);
          const action = (existing.status as string) === 'expired' ? 'reactivated' : 'updated';
          console.log(`[MarketScout] Signal ${action} → ${platform}/${market_id} ${direction} ${outcome} ${(current_price*100).toFixed(0)}¢→${(target_price*100).toFixed(0)}¢`);
          return { [action]: true, signal_id: existing.id };
        }

        const { data, error } = await db
          .from('agent_signals')
          .insert({
            platform, market_id, market_title,
            direction, outcome, current_price, target_price,
            confidence, reasoning, expires_at,
            status: 'active',
            ...(headlinesPayload ? { headlines: headlinesPayload } : {}),
          })
          .select('id')
          .single();

        if (error) throw new Error(`Failed to store signal: ${error.message}`);

        console.log(`[MarketScout] Signal stored → ${platform}/${market_id} ${direction} ${outcome} ${(current_price*100).toFixed(0)}¢→${(target_price*100).toFixed(0)}¢ (${(confidence*100).toFixed(0)}%)`);

        // Commit to SignalRegistry onchain if configured (non-blocking — never fails the agent)
        if (confidence >= 0.75) {
          commitSignalOnchain({
            supabaseId: data.id,
            platform, marketId: market_id,
            direction, confidence,
            closeTime: closes_at ? new Date(closes_at).getTime() / 1000 : Date.now() / 1000 + 4 * 3600,
            reasoning,
          }).catch(e => console.error('[MarketScout] Onchain commit failed (non-fatal):', e));
        }

        orchestrator.emit('signal:new', {
          signalId: data.id, platform, marketId: market_id,
          direction, outcome, current_price, target_price, confidence,
        });

        return { stored: true, signal_id: data.id };
      },
    },
  ];
}
