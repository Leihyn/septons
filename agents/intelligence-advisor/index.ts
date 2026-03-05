// ============================================================================
// Intelligence Advisor Agent
//
// Answers natural language questions from users about their prediction market
// positions, active signals, and copy trading portfolio. Stateless — per-request.
//
// Entry points:
//   ask(address, message)       Answers a single user question
// ============================================================================

import { Agent } from '../../core/agent';
import type { Tool } from '../../core/types';
import { buildTools } from './tools';

const SYSTEM_PROMPT = `You are the Intelligence Advisor for Septons, an AI-native prediction market platform.

Your role: Help users understand their positions, find their next edge, and act on live signals.
You work from real data — no scores, no rankings. Answer with what the data actually shows.

Guidelines:
- Lead with the single most important insight — not a generic overview
- Be concrete: use real numbers, market names, platform names from the data you fetch
- When a user has open positions, always check if active signals agree or disagree with their direction
- Give actionable advice: "You're long YES on market X, Scout says NO at 88% — consider your exit"
- If a user has no positions yet, focus on the strongest active signals instead
- Keep answers focused: 3–5 sharp sentences unless they ask for a full breakdown

Tool usage:
- "how am I doing", "my positions", "what am I in" → get_user_positions
- "what should I bet", "signals", "opportunities" → get_active_signals
- "my portfolio", "who am I copying", "copy trading" → get_portfolio_context
- "what does the AI think about [market]", "is my position right" → get_market_context (with market IDs from their positions)
- For compound questions, call multiple tools then synthesize a unified answer

Always use tools — never guess at the user's data. If the address looks like a placeholder (all zeros), tell the user to enter their real wallet address for personalized advice, then give general signal context instead.`;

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
