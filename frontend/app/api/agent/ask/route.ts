import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import Anthropic from '@anthropic-ai/sdk';

export const dynamic = 'force-dynamic';

// ── Model ────────────────────────────────────────────────────────────────────
const MODEL  = process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-6';
// Lazily initialised so the module can load without env vars during build
let _anthropic: Anthropic | null = null;
function getAnthropic(): Anthropic {
  if (!_anthropic) _anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return _anthropic;
}

// ── System prompt ─────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are the Intelligence Advisor for Septons, an AI-native prediction market protocol.

Your role: Help users understand their prediction performance and find their next edge.

Guidelines:
- Lead with the single most important insight — not a generic overview
- Be concrete: use real numbers, percentages, and platform names from the data you fetch
- Give actionable advice ("increase bet count on Polymarket to tighten your Wilson interval") not vague guidance
- If a user is new or has few bets, be honest — tell them what they need to build a track record
- Keep answers focused: 3–5 sharp sentences unless they ask for a full breakdown

Tool usage:
- "my score", "SeptonScore", "why is my score..." → call explain_score
- "how am I doing", "my performance", "my stats" → call get_user_stats
- "what should I bet", "opportunities", "signals", "markets" → call get_market_recommendations
- "how do I compare", "leaderboard", "rank", "top traders" → call get_leaderboard_context
- For compound questions, call multiple tools then give a unified answer

Always use tools — never guess at the user's data.`;

// ── Wilson score helper ───────────────────────────────────────────────────────
function wilsonScore(wins: number, total: number): number {
  if (total === 0) return 0;
  const z = 1.96, z2 = z * z;
  const p = wins / total;
  return (p + z2 / (2 * total)) / (1 + z2 / total);
}

// ── Tool definitions ──────────────────────────────────────────────────────────
const TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: 'get_user_stats',
    description:
      "Fetches a user's full prediction market performance: SeptonScore, win rate, total bets, volume, and per-platform breakdown.",
    input_schema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: 'User wallet address.' },
      },
      required: ['address'],
    },
  },
  {
    name: 'explain_score',
    description:
      "Detailed SeptonScore breakdown — Wilson confidence interval calculation, what's dragging the score, and a concrete improvement roadmap.",
    input_schema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: 'User wallet address.' },
      },
      required: ['address'],
    },
  },
  {
    name: 'get_market_recommendations',
    description:
      "Active AI market signals matched to platforms where the user has historically performed best.",
    input_schema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: 'User wallet address.' },
        limit:   { type: 'number', description: 'Max signals to return (default 5).' },
      },
      required: ['address'],
    },
  },
  {
    name: 'get_leaderboard_context',
    description:
      "User's leaderboard rank, gap to the trader above them, and comparison against the top 3 performers.",
    input_schema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: 'User wallet address.' },
      },
      required: ['address'],
    },
  },
];

// ── Tool executors ────────────────────────────────────────────────────────────
// These run server-side inside the Next.js API route, using the anon Supabase client.

async function execGetUserStats(address: string) {
  const { data, error } = await supabase
    .from('user_platform_stats')
    .select(`
      score, total_bets, wins, losses, win_rate, volume,
      last_updated, platform_id,
      users!inner(wallet_address, username)
    `)
    .eq('users.wallet_address', address);

  if (error) throw new Error(error.message);
  if (!data?.length) return { error: 'User not found or no bets recorded', address };

  const user       = (data[0].users as unknown as { wallet_address: string; username?: string });
  const total_bets = data.reduce((s, r) => s + r.total_bets, 0);
  const total_wins = data.reduce((s, r) => s + r.wins, 0);
  const total_vol  = data.reduce((s, r) => s + Number(r.volume), 0);
  const best_score = Math.max(...data.map(r => r.score));
  const overall_wr = total_bets > 0 ? total_wins / total_bets : 0;

  const platforms = data
    .map(r => ({
      platform_id: r.platform_id,
      score: r.score,
      total_bets: r.total_bets,
      wins: r.wins,
      win_rate: r.win_rate,
      volume: Number(r.volume),
      last_updated: r.last_updated,
    }))
    .sort((a, b) => b.score - a.score);

  const last_active = data.reduce((l, r) => r.last_updated > l ? r.last_updated : l, data[0].last_updated);
  const days_since  = Math.round((Date.now() - new Date(last_active).getTime()) / 86_400_000);

  return {
    address,
    username:            user.username ?? null,
    septon_score:        best_score,
    overall_win_rate:    parseFloat(overall_wr.toFixed(4)),
    total_bets,
    total_wins,
    total_volume:        parseFloat(total_vol.toFixed(4)),
    active_platforms:    data.length,
    days_since_last_bet: days_since,
    best_platform:       platforms[0],
    weakest_platform:    platforms.length > 1 ? platforms[platforms.length - 1] : null,
    platforms,
  };
}

async function execExplainScore(address: string) {
  const { data, error } = await supabase
    .from('user_platform_stats')
    .select(`
      score, total_bets, wins, win_rate, volume, platform_id,
      users!inner(wallet_address)
    `)
    .eq('users.wallet_address', address);

  if (error) throw new Error(error.message);
  if (!data?.length) return { error: 'No stats found for this address', address };

  const total_bets = data.reduce((s, r) => s + r.total_bets, 0);
  const total_wins = data.reduce((s, r) => s + r.wins, 0);
  const best_score = Math.max(...data.map(r => r.score));
  const current_wr = total_bets > 0 ? total_wins / total_bets : 0;
  const current_ws = wilsonScore(total_wins, total_bets);

  const wr_target    = Math.min(1, current_wr + 0.05);
  const more_bets    = total_bets + 20;
  const more_wins    = Math.round(total_wins + 20 * current_wr);
  const ws_more_bets = wilsonScore(more_wins, more_bets);
  const ws_better_wr = wilsonScore(Math.round(total_bets * wr_target), total_bets);

  const issues: string[]    = [];
  const strengths: string[] = [];

  if (total_bets < 20)    issues.push(`Low sample (${total_bets} bets) — Wilson interval is wide`);
  if (current_wr < 0.52)  issues.push(`Win rate ${(current_wr * 100).toFixed(1)}% below 52% threshold`);
  if (data.length < 2)    issues.push('Single-platform activity — diversity bonus not applied');
  if (total_bets >= 50)   strengths.push(`Strong sample (${total_bets} bets) provides statistical credibility`);
  if (current_wr >= 0.60) strengths.push(`Win rate ${(current_wr * 100).toFixed(1)}% is top-quartile`);
  if (data.length >= 3)   strengths.push(`Active on ${data.length} platforms — diversity multiplier applied`);

  return {
    address,
    current_score: best_score,
    formula: 'SeptonScore ≈ Wilson(wins, total_bets) × volume_multiplier × platform_diversity_bonus',
    inputs: {
      total_bets,
      total_wins,
      win_rate:     parseFloat((current_wr * 100).toFixed(2)) + '%',
      wilson_score: parseFloat(current_ws.toFixed(4)),
      platforms:    data.length,
    },
    drivers: { issues, strengths },
    improvement_scenarios: {
      plus_20_bets:   { delta_wilson: parseFloat((ws_more_bets - current_ws).toFixed(4)), description: '+20 bets at same WR' },
      plus_5pct_wr:   { delta_wilson: parseFloat((ws_better_wr - current_ws).toFixed(4)), description: `+5% win rate → ${(wr_target*100).toFixed(1)}%` },
    },
    next_milestone: best_score < 200 ? { target: 200, meaning: 'Leaderboard eligible for Portfolio Manager' }
      : best_score < 500 ? { target: 500, meaning: 'Top-tier — copy-trade allocation eligible' }
      : { target: 900, meaning: 'Elite — max quality_score in Portfolio Manager' },
  };
}

async function execGetMarketRecommendations(address: string, limit: number) {
  const { data: statsData } = await supabase
    .from('user_platform_stats')
    .select(`score, total_bets, wins, win_rate, platform_id, users!inner(wallet_address)`)
    .eq('users.wallet_address', address)
    .gte('total_bets', 3);

  const strongPlatforms = new Set(
    (statsData ?? [])
      .filter(r => r.win_rate >= 0.50)
      .map(r => String(r.platform_id))
  );

  const { data: signals, error } = await supabase
    .from('agent_signals')
    .select('id, platform, market_title, direction, confidence, reasoning, current_odds, volume_usd, closes_at')
    .eq('status', 'active')
    .gt('expires_at', new Date().toISOString())
    .order('confidence', { ascending: false })
    .limit(20);

  if (error) throw new Error(error.message);

  const all = signals ?? [];
  const matched   = all.filter(s => strongPlatforms.has(String(s.platform)));
  const unmatched = all.filter(s => !strongPlatforms.has(String(s.platform)));

  return {
    address,
    strong_platforms:     Array.from(strongPlatforms),
    total_active_signals: all.length,
    recommendations: [...matched, ...unmatched].slice(0, limit).map(s => ({
      signal_id:       s.id,
      platform:        s.platform,
      market_title:    s.market_title,
      direction:       s.direction,
      confidence:      s.confidence,
      current_odds:    s.current_odds,
      volume_usd:      s.volume_usd,
      closes_at:       s.closes_at,
      reasoning:       s.reasoning,
      matches_profile: strongPlatforms.has(String(s.platform)),
    })),
  };
}

async function execGetLeaderboardContext(address: string) {
  const { data, error } = await supabase
    .from('user_platform_stats')
    .select(`score, total_bets, wins, win_rate, volume, users!inner(wallet_address, username)`)
    .gte('total_bets', 1)
    .order('score', { ascending: false })
    .limit(200);

  if (error) throw new Error(error.message);

  const byAddress = new Map<string, {
    address: string; username?: string;
    score: number; total_bets: number; wins: number; win_rate: number; volume: number;
  }>();

  for (const row of data ?? []) {
    const user = row.users as unknown as { wallet_address: string; username?: string };
    const addr = user.wallet_address;
    const ex   = byAddress.get(addr);
    if (!ex) {
      byAddress.set(addr, {
        address: addr, username: user.username ?? undefined,
        score: row.score, total_bets: row.total_bets, wins: row.wins,
        win_rate: row.win_rate, volume: Number(row.volume),
      });
    } else {
      if (row.score > ex.score) { ex.score = row.score; ex.win_rate = row.win_rate; }
      ex.total_bets += row.total_bets;
      ex.wins       += row.wins;
      ex.volume     += Number(row.volume);
    }
  }

  const ranked     = Array.from(byAddress.values()).sort((a, b) => b.score - a.score);
  const userIndex  = ranked.findIndex(t => t.address === address);

  if (userIndex === -1) return { error: 'Not on leaderboard yet (need at least 1 bet)', address };

  const me    = ranked[userIndex];
  const rank  = userIndex + 1;
  const above = userIndex > 0 ? ranked[userIndex - 1] : null;
  const pct   = Math.round((1 - userIndex / ranked.length) * 100);

  return {
    address,
    rank,
    total_traders: ranked.length,
    percentile:    pct + 'th',
    user_stats:    { score: me.score, win_rate: (me.win_rate * 100).toFixed(2) + '%', total_bets: me.total_bets },
    trader_above:  above ? { address: above.address, username: above.username ?? null, score: above.score, win_rate: (above.win_rate*100).toFixed(2)+'%', total_bets: above.total_bets } : null,
    gap:           above ? { score: above.score - me.score, win_rate: ((above.win_rate - me.win_rate)*100).toFixed(2)+'%', bets: above.total_bets - me.total_bets } : null,
    top_3:         ranked.slice(0, 3).map((t, i) => ({ rank: i+1, address: t.address, username: t.username ?? null, score: t.score, win_rate: (t.win_rate*100).toFixed(2)+'%', total_bets: t.total_bets })),
  };
}

// ── Main agentic loop (inline, no import from services/) ─────────────────────
async function runAdvisorLoop(
  messages: Anthropic.MessageParam[]
): Promise<{ result: string; tokensUsed: number }> {
  const anthropic   = getAnthropic();
  let   current     = [...messages];
  let   totalTokens = 0;

  for (let i = 0; i < 8; i++) {
    const response = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: 2048,
      system:     SYSTEM_PROMPT,
      tools:      TOOL_DEFINITIONS,
      messages:   current,
    });

    totalTokens += response.usage.input_tokens + response.usage.output_tokens;

    if (response.stop_reason === 'end_turn') {
      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map(b => b.text)
        .join('');
      return { result: text, tokensUsed: totalTokens };
    }

    if (response.stop_reason === 'tool_use') {
      current = [...current, { role: 'assistant', content: response.content }];

      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;
        const inp = block.input as Record<string, unknown>;
        try {
          const addr = ((inp.address as string) ?? '').toLowerCase();
          let raw: unknown;
          switch (block.name) {
            case 'get_user_stats':
              raw = await execGetUserStats(addr); break;
            case 'explain_score':
              raw = await execExplainScore(addr); break;
            case 'get_market_recommendations':
              raw = await execGetMarketRecommendations(addr, Number(inp.limit ?? 5)); break;
            case 'get_leaderboard_context':
              raw = await execGetLeaderboardContext(addr); break;
            default:
              raw = { error: `Unknown tool: ${block.name}` };
          }
          results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(raw) });
        } catch (err) {
          results.push({
            type: 'tool_result', tool_use_id: block.id, is_error: true,
            content: `Error: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }
      current = [...current, { role: 'user', content: results }];
      continue;
    }

    break;
  }

  throw new Error('Advisor loop hit max iterations');
}

// ── Route handler ─────────────────────────────────────────────────────────────

/**
 * POST /api/agent/ask
 *
 * Answers a natural language question from a user about their prediction
 * market performance. Supports conversation history — previous turns are
 * loaded from agent_conversations and included in the context window.
 *
 * Body:
 *   address   string  user's wallet address (required)
 *   message   string  the user's question (required)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { address?: string; message?: string };
    const { address, message } = body;

    if (!address || !message) {
      return NextResponse.json(
        { success: false, error: 'address and message are required' },
        { status: 400 }
      );
    }

    const normalizedAddr = address.toLowerCase();

    // ── Load conversation history (last 10 turns) ──────────────────────────
    const { data: history } = await supabase
      .from('agent_conversations')
      .select('role, message')
      .eq('user_address', normalizedAddr)
      .order('created_at', { ascending: false })
      .limit(10);

    // Reverse to chronological order
    const prior = (history ?? []).reverse();

    // Build messages array: prior turns + new user message
    const messages: Anthropic.MessageParam[] = [
      ...prior.map(h => ({
        role:    h.role as 'user' | 'assistant',
        content: h.message,
      })),
      {
        role:    'user' as const,
        content: `My wallet address is ${normalizedAddr}.\n\n${message}`,
      },
    ];

    // ── Store the user's message ──────────────────────────────────────────
    await supabase.from('agent_conversations').insert({
      user_address: normalizedAddr,
      role:         'user',
      message,
    });

    // ── Run the advisor agentic loop ───────────────────────────────────────
    const { result, tokensUsed } = await runAdvisorLoop(messages);

    // ── Store the assistant's response ────────────────────────────────────
    await supabase.from('agent_conversations').insert({
      user_address: normalizedAddr,
      role:         'assistant',
      message:      result,
    });

    return NextResponse.json({
      success:     true,
      response:    result,
      tokens_used: tokensUsed,
      timestamp:   Date.now(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[/api/agent/ask]', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/**
 * GET /api/agent/ask
 *
 * Returns the last N messages in a user's conversation history.
 *
 * Query params:
 *   address  string  user wallet address (required)
 *   limit    number  messages to return (default 20)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const address = searchParams.get('address');
    const limit   = Math.min(50, Number(searchParams.get('limit') ?? 20));

    if (!address) {
      return NextResponse.json(
        { success: false, error: 'address query param required' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('agent_conversations')
      .select('role, message, created_at')
      .eq('user_address', address.toLowerCase())
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return NextResponse.json({
      success:  true,
      address,
      messages: (data ?? []).reverse(), // return chronological
      timestamp: Date.now(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[/api/agent/ask GET]', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
