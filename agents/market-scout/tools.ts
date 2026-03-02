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
          'Persists a trading signal to the database and notifies downstream agents. ' +
          'Only call this when you have a clear directional view and confidence >= 0.65. ' +
          'The function deduplicates — if an active signal already exists for this market_id ' +
          'on the same platform, it returns the existing signal ID without creating a duplicate.',
        input_schema: {
          type: 'object' as const,
          properties: {
            platform: {
              type: 'string',
              description: 'Platform identifier, e.g. "polymarket".',
            },
            market_id: {
              type: 'string',
              description: 'The market id from fetch_markets.',
            },
            market_title: {
              type: 'string',
              description: 'Human-readable market question.',
            },
            direction: {
              type: 'string',
              enum: ['YES', 'NO', 'BULL', 'BEAR'],
              description: 'Directional signal.',
            },
            confidence: {
              type: 'number',
              description: 'Your confidence in this signal (0.0–1.0). Must be >= 0.65.',
            },
            reasoning: {
              type: 'string',
              description: 'Concise explanation of why this signal exists (1–3 sentences).',
            },
            current_odds: {
              type: 'number',
              description: 'Current implied probability of the YES/BULL outcome.',
            },
            volume_usd: {
              type: 'number',
              description: 'Market volume in USD.',
            },
            closes_at: {
              type: 'string',
              description: 'ISO timestamp when the market resolves.',
            },
          },
          required: ['platform', 'market_id', 'market_title', 'direction', 'confidence', 'reasoning'],
        },
      },

      async execute(input) {
        const {
          platform, market_id, market_title, direction,
          confidence, reasoning, current_odds, volume_usd, closes_at,
        } = input as {
          platform: string; market_id: string; market_title: string;
          direction: 'YES' | 'NO' | 'BULL' | 'BEAR';
          confidence: number; reasoning: string;
          current_odds?: number; volume_usd?: number; closes_at?: string;
        };

        // Enforce minimum confidence in code — don't rely solely on the prompt
        if (confidence < 0.65) {
          return { skipped: true, reason: `Confidence ${confidence} is below 0.65 threshold` };
        }

        // Deduplication check
        const { data: existing } = await db
          .from('agent_signals')
          .select('id')
          .eq('platform', platform)
          .eq('market_id', market_id)
          .eq('status', 'active')
          .maybeSingle();

        if (existing) {
          console.log(`[MarketScout] Signal already active for ${market_id} — skipping`);
          return { skipped: true, signal_id: existing.id, reason: 'Active signal already exists' };
        }

        // Signal expires in 4 hours OR at market close, whichever is sooner
        const fourHoursOut = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
        const expires_at = closes_at && closes_at < fourHoursOut ? closes_at : fourHoursOut;

        const { data, error } = await db
          .from('agent_signals')
          .insert({
            platform,
            market_id,
            market_title,
            direction,
            confidence,
            reasoning,
            current_odds: current_odds ?? null,
            volume_usd: volume_usd ?? null,
            closes_at: closes_at ?? null,
            expires_at,
            status: 'active',
          })
          .select('id')
          .single();

        if (error) throw new Error(`Failed to store signal: ${error.message}`);

        console.log(`[MarketScout] Signal stored → id=${data.id} ${platform}/${market_id} ${direction} (${(confidence * 100).toFixed(0)}%)`);

        // Notify downstream agents
        orchestrator.emit('signal:new', {
          signalId: data.id,
          platform,
          marketId: market_id,
          direction,
          confidence,
        });

        return { stored: true, signal_id: data.id };
      },
    },
  ];
}
