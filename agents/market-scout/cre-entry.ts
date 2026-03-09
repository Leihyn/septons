/**
 * CRE Workflow entry point — Phase 5 of BUILD_PLAN.md.
 *
 * This is the offchain-computation step in cre-workflow.yaml.
 * It runs one Market Scout tick and outputs a single high-confidence
 * signal for the CRE workflow to commit and broadcast.
 *
 * Output shape (written to stdout as JSON):
 * {
 *   hasSignal:     boolean
 *   signalId:      string  (bytes32 hex — keccak256 of platform+marketId)
 *   platform:      string
 *   marketId:      string
 *   direction:     string
 *   confidence:    number  (basis points: 7500 = 75%)
 *   closeTime:     number  (unix seconds)
 *   reasoningHash: string  (bytes32 hex)
 * }
 *
 * If no high-confidence signal is found this tick, outputs { hasSignal: false }.
 * The CRE workflow condition `confidence >= 7500` gates the commit-signal step.
 */

import 'dotenv/config';
import { fetchMarkets, SUPPORTED_PLATFORMS } from './fetchers';
import { scoreAndFilter } from './scorer';
import { fetchHeadlines, formatHeadlines } from '../../lib/news';
import { keccak256, encodePacked, toHex } from 'viem';

// Inline a lightweight Claude call — avoid importing the full agent class
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MIN_CONFIDENCE_BPS = 7500; // 75% — must match cre-workflow.yaml condition

async function run() {
  const [allMarkets, headlines] = await Promise.all([
    fetchMarkets(SUPPORTED_PLATFORMS, 30),
    fetchHeadlines(10),
  ]);

  const candidates = scoreAndFilter(allMarkets).slice(0, 10);

  if (candidates.length === 0) {
    output({ hasSignal: false });
    return;
  }

  const newsContext = formatHeadlines(headlines);
  const marketsList = candidates.map(({ market, score }) => ({
    id:            market.id,
    platform:      market.platform,
    title:         market.title,
    current_price: market.probability,
    outcome:       market.outcome ?? 'YES',
    closes_at:     market.closes_at,
    score:         score.composite_score,
  }));

  const prompt = [
    newsContext ? newsContext + '\n\n' : '',
    'You are evaluating prediction markets for a single high-confidence signal.\n',
    'Pick the ONE market with the strongest edge (your estimated probability vs current_price >= 5pp).\n',
    'If none qualifies, reply with exactly: NO_SIGNAL\n\n',
    'Otherwise reply with JSON:\n',
    '{"platform":"...","market_id":"...","direction":"YES|NO|BULL|BEAR","confidence":0.82,"reasoning":"..."}\n\n',
    'Markets:\n',
    JSON.stringify(marketsList, null, 2),
  ].join('');

  const msg = await client.messages.create({
    model:      process.env.LLM_MODEL ?? process.env.CLAUDE_MODEL ?? 'claude-haiku-4-5-20251001',
    max_tokens: 512,
    messages:   [{ role: 'user', content: prompt }],
  });

  const text = (msg.content[0] as { text: string }).text.trim();

  if (text === 'NO_SIGNAL' || text.startsWith('NO_')) {
    output({ hasSignal: false });
    return;
  }

  let parsed: { platform: string; market_id: string; direction: string; confidence: number; reasoning: string };
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    output({ hasSignal: false });
    return;
  }

  const confidenceBps = Math.round(parsed.confidence * 10_000);
  if (confidenceBps < MIN_CONFIDENCE_BPS) {
    output({ hasSignal: false });
    return;
  }

  // Find market to get closeTime
  const market = candidates.find(c => c.market.id === parsed.market_id || c.market.platform === parsed.platform)?.market;
  const closeTime = market?.closes_at
    ? Math.floor(new Date(market.closes_at).getTime() / 1000)
    : Math.floor(Date.now() / 1000) + 4 * 3600;

  const signalId      = keccak256(encodePacked(['string', 'string'], [parsed.platform, parsed.market_id]));
  const reasoningHash = keccak256(toHex(parsed.reasoning));

  output({
    hasSignal:     true,
    signalId,
    platform:      parsed.platform,
    marketId:      parsed.market_id,
    direction:     parsed.direction,
    confidence:    confidenceBps,
    closeTime,
    reasoningHash,
  });
}

function output(data: Record<string, unknown>) {
  process.stdout.write(JSON.stringify(data) + '\n');
}

run().catch(e => {
  console.error('[cre-entry] Error:', e);
  output({ hasSignal: false });
});
