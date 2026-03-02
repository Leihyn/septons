// ============================================================================
// Intelligence Advisor Agent
//
// Answers natural language questions from users about their prediction market
// performance. Unlike the other agents, this is STATELESS and per-request —
// it is NOT scheduled on a cron. Instead it is instantiated on each
// POST /api/agent/ask API call.
//
// It has access to four tools that assemble user context on demand:
//   get_user_stats              Full performance across all platforms
//   explain_score               SeptonScore breakdown + improvement plan
//   get_market_recommendations  Active signals matched to user's strong platforms
//   get_leaderboard_context     Rank, gap to next tier, top-trader comparison
//
// Entry points:
//   ask(address, message)       Answers a single user question
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import { buildTools } from './tools';

const SYSTEM_PROMPT = `You are the Intelligence Advisor for Septons, an AI-native prediction market protocol.

Your role: Help users understand their prediction performance and find their next edge.

Guidelines:
- Lead with the single most important insight — not a generic overview
- Be concrete: use real numbers, percentages, platform names from the data you fetch
- Give actionable advice ("increase bet count on Polymarket to tighten your Wilson interval") not vague guidance ("trade more")
- If a user is new or has few bets, be honest — tell them what they need to do to build a meaningful track record
- Keep answers focused: 3–5 sharp sentences unless they're asking for a full breakdown

Tool usage:
- "my score", "SeptonScore", "why is my score..." → call explain_score
- "how am I doing", "my performance", "my stats" → call get_user_stats
- "what should I bet", "opportunities", "signals", "markets" → call get_market_recommendations
- "how do I compare", "leaderboard", "rank", "top traders", "am I close to top" → call get_leaderboard_context
- For compound questions, call multiple tools then give a unified answer

Always use tools — never guess at the user's data. The numbers must come from the real database.`;

export class IntelligenceAdvisor extends Agent {
  readonly name = 'intelligence-advisor';
  readonly systemPrompt = SYSTEM_PROMPT;
  readonly tools: Tool[];

  constructor() {
    super();
    this.tools = buildTools();
  }

  /**
   * Answers a user's natural language question about their prediction performance.
   * Called per-request — not on a cron schedule.
   *
   * @param address  User's wallet address
   * @param message  The user's question in plain English
   * @returns        The advisor's response text
   */
  async ask(address: string, message: string): Promise<string> {
    const prompt =
      `User wallet: ${address}\n\n` +
      `User question: ${message}\n\n` +
      `Fetch the relevant data using your tools, then give a direct, actionable answer. ` +
      `Always use at least one tool — don't answer from memory alone.`;

    const result = await this.run(prompt, { maxIterations: 8, maxTokens: 2048 });
    return result.result;
  }
}
