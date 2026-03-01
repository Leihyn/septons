import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const CLAUDE_MODEL = process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-6';

// How long to wait between retries on rate-limit errors (doubles each attempt)
const RETRY_BASE_MS = 2000;

export interface AgentLoopResult {
  result: string;
  tokensUsed: number;
  iterations: number;
}

export interface AgentLoopParams {
  system: string;
  messages: Anthropic.MessageParam[];
  tools: Anthropic.Tool[];
  executeTool: (name: string, input: Record<string, unknown>) => Promise<unknown>;
  maxIterations?: number;
  maxTokens?: number;
}

// ---------------------------------------------------------------------------
// Retry helper — backs off on Anthropic rate-limit (429) errors only.
// Other errors surface immediately.
// ---------------------------------------------------------------------------
async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const isRateLimit = err instanceof Anthropic.APIError && err.status === 429;
      if (!isRateLimit || attempt === maxRetries) throw err;
      const delay = RETRY_BASE_MS * Math.pow(2, attempt - 1);
      console.warn(`[claude] Rate limited — retrying in ${delay}ms (attempt ${attempt}/${maxRetries})`);
      await new Promise(r => setTimeout(r, delay));
    }
  }
  // TypeScript needs this even though the loop always throws or returns
  throw new Error('Unreachable');
}

// ---------------------------------------------------------------------------
// Core agentic loop
//
// Sends messages to Claude, executes any tool calls, feeds results back,
// and repeats until Claude returns a final text response (stop_reason: end_turn).
//
// Throws if:
//   - maxIterations is exceeded (runaway agent guard)
//   - an unexpected stop_reason is returned
//   - a tool throws and is_error propagation isn't sufficient
// ---------------------------------------------------------------------------
export async function runAgentLoop(params: AgentLoopParams): Promise<AgentLoopResult> {
  const {
    system,
    tools,
    executeTool,
    maxIterations = 10,
    maxTokens = 4096,
  } = params;

  let messages: Anthropic.MessageParam[] = [...params.messages];
  let totalTokens = 0;
  let iterations = 0;

  while (iterations < maxIterations) {
    iterations++;

    const response = await withRetry(() =>
      anthropic.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: maxTokens,
        system,
        tools,
        messages,
      })
    );

    totalTokens += response.usage.input_tokens + response.usage.output_tokens;

    // ── Final answer ────────────────────────────────────────────────────────
    if (response.stop_reason === 'end_turn') {
      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map(b => b.text)
        .join('');

      return { result: text, tokensUsed: totalTokens, iterations };
    }

    // ── Tool calls ──────────────────────────────────────────────────────────
    if (response.stop_reason === 'tool_use') {
      // 1. Append the assistant's full content (includes tool_use blocks)
      messages = [...messages, { role: 'assistant', content: response.content }];

      // 2. Execute each tool and collect results
      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;

        try {
          const raw = await executeTool(block.name, block.input as Record<string, unknown>);
          const content = typeof raw === 'string' ? raw : JSON.stringify(raw);
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`[claude] Tool "${block.name}" threw: ${msg}`);
          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: `Error executing ${block.name}: ${msg}`,
            is_error: true,
          });
        }
      }

      // 3. Feed results back for next iteration
      messages = [...messages, { role: 'user', content: toolResults }];
      continue;
    }

    throw new Error(`[claude] Unexpected stop_reason: "${response.stop_reason}"`);
  }

  throw new Error(
    `[claude] Agent loop hit max iterations (${maxIterations}). ` +
    'Check the agent prompt or raise maxIterations.'
  );
}
