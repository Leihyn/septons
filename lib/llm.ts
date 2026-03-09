// ============================================================================
// LLM Client — OpenAI-compatible (Groq, OpenRouter, Ollama, Claude, or any provider)
//
// Provider-agnostic. To switch provider, set:
//   LLM_BASE_URL   — e.g. https://api.groq.com/openai/v1
//   LLM_API_KEY    — provider API key
//   LLM_MODEL      — model name on that provider (falls back to LLM_MODEL for compat)
//
// Works with any OpenAI-compatible endpoint: Groq, OpenRouter, Ollama, Anthropic, etc.
// ============================================================================

import OpenAI from 'openai';
import type { ChatCompletionTool, ChatCompletionMessageParam } from 'openai/resources/chat/completions';

// Provider config — Groq by default
const BASE_URL = process.env.LLM_BASE_URL ?? 'https://api.groq.com/openai/v1';
const API_KEY  = process.env.LLM_API_KEY  ?? process.env.GROQ_API_KEY ?? '';

export const LLM_MODEL = process.env.LLM_MODEL ?? process.env.CLAUDE_MODEL ?? 'meta-llama/llama-3.3-70b-instruct';

const client = new OpenAI({ baseURL: BASE_URL, apiKey: API_KEY });

const RETRY_BASE_MS = 2000;

export interface AgentLoopResult {
  result: string;
  tokensUsed: number;
  iterations: number;
}

export interface AgentLoopParams {
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  tools: ChatCompletionTool[];
  executeTool: (name: string, input: Record<string, unknown>) => Promise<unknown>;
  maxIterations?: number;
  maxTokens?: number;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      const isRateLimit = status === 429;
      if (!isRateLimit || attempt === maxRetries) throw err;
      const delay = RETRY_BASE_MS * Math.pow(2, attempt - 1);
      console.warn(`[llm] Rate limited — retrying in ${delay}ms (attempt ${attempt}/${maxRetries})`);
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw new Error('Unreachable');
}

export async function runAgentLoop(params: AgentLoopParams): Promise<AgentLoopResult> {
  const {
    system,
    tools,
    executeTool,
    maxIterations = 10,
    maxTokens = 4096,
  } = params;

  // Build initial messages with system prompt prepended
  let messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    ...params.messages,
  ];

  let totalTokens = 0;
  let iterations = 0;

  while (iterations < maxIterations) {
    iterations++;

    const response = await withRetry(() =>
      client.chat.completions.create({
        model: LLM_MODEL,
        max_tokens: maxTokens,
        tools,
        tool_choice: 'auto',
        messages,
      })
    );

    const choice = response.choices[0];
    totalTokens += (response.usage?.total_tokens ?? 0);

    // ── Final answer ─────────────────────────────────────────────────────────
    if (choice.finish_reason === 'stop' || !choice.message.tool_calls?.length) {
      // Some providers (Cerebras reasoning models) include a separate
      // `reasoning` field — extract only the user-facing `content`.
      // Some providers (Cerebras reasoning models) put output in `reasoning` not `content`
      const msg = choice.message as Record<string, unknown>;
      const text = (msg.content as string) ?? (msg.reasoning as string) ?? '';
      return { result: text, tokensUsed: totalTokens, iterations };
    }

    // ── Tool calls ───────────────────────────────────────────────────────────
    // 1. Append assistant message with tool_calls
    messages = [...messages, choice.message];

    // 2. Execute each tool and append results
    for (const call of choice.message.tool_calls ?? []) {
      // OpenAI SDK unions function and custom tool calls; narrow to function type
      if (call.type !== 'function') continue;
      const fn = (call as { type: 'function'; id: string; function: { name: string; arguments: string } }).function;
      let content: string;
      try {
        const input = JSON.parse(fn.arguments) as Record<string, unknown>;
        const raw   = await executeTool(fn.name, input);
        content     = typeof raw === 'string' ? raw : JSON.stringify(raw);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[llm] Tool "${fn.name}" threw: ${msg}`);
        content = `Error executing ${fn.name}: ${msg}`;
      }

      messages = [
        ...messages,
        { role: 'tool', tool_call_id: call.id, content },
      ];
    }
  }

  throw new Error(
    `[llm] Agent loop hit max iterations (${maxIterations}). ` +
    'Check the agent prompt or raise maxIterations.'
  );
}
