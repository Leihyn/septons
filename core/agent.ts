import { runAgentLoop, type AgentLoopResult } from '../lib/llm';
import type { ChatCompletionTool } from 'openai/resources/chat/completions';
import { log } from '../lib/logger';
import type { Tool, ToolDefinition } from './types';

// Convert our neutral ToolDefinition (Anthropic-shaped) to OpenAI's format
function toOpenAITool(def: ToolDefinition): ChatCompletionTool {
  return {
    type: 'function',
    function: {
      name:        def.name,
      description: def.description,
      parameters:  def.input_schema as Record<string, unknown>,
    },
  };
}

// Max context entries to carry between agent cycles.
// Each entry is a short summary (not full tool results) to stay within token budgets.
const MAX_CONTEXT_ENTRIES = 8;

// ---------------------------------------------------------------------------
// Base Agent
//
// Every concrete agent (MarketScout, AutonomousTrader, etc.) extends this.
// Subclasses define:
//   - name          unique identifier, written to agent_logs
//   - systemPrompt  persona + task instructions
//   - tools         array of Tool (definition + executor)
//
// The protected `run()` method handles the full LLM agentic loop and
// automatically logs timing, token usage, and errors to agent_logs.
//
// Rolling context: each run() appends a short summary of what happened
// (message + truncated result) to `_context`. Subsequent runs include
// this as conversation history, giving the agent memory across cycles.
// ---------------------------------------------------------------------------
export abstract class Agent {
  abstract readonly name: string;
  abstract readonly systemPrompt: string;
  abstract readonly tools: Tool[];

  /** Rolling context buffer — carries summaries between run() calls. */
  private _context: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  // ── Core runner ───────────────────────────────────────────────────────────

  protected async run(
    message: string,
    options: { maxIterations?: number; maxTokens?: number } = {}
  ): Promise<AgentLoopResult> {
    const start = Date.now();

    try {
      // Build messages: rolling context + current message
      const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
        ...this._context,
        { role: 'user', content: message },
      ];

      const result = await runAgentLoop({
        system: this.systemPrompt,
        messages,
        tools: this.tools.map(t => toOpenAITool(t.definition)),
        executeTool: (name, input) => {
          const tool = this.tools.find(t => t.definition.name === name);
          if (!tool) throw new Error(`Agent "${this.name}" has no tool named "${name}"`);
          return tool.execute(input);
        },
        ...options,
      });

      // Append to rolling context (truncated to avoid token bloat)
      this._context.push(
        { role: 'user', content: message.slice(0, 500) },
        { role: 'assistant', content: result.result.slice(0, 500) },
      );

      // Evict oldest entries when over budget
      while (this._context.length > MAX_CONTEXT_ENTRIES * 2) {
        this._context.splice(0, 2);
      }

      await log({
        agent_name: this.name,
        action: 'run',
        input: { message },
        output: { result: result.result.slice(0, 2000), iterations: result.iterations },
        tokens_used: result.tokensUsed,
        duration_ms: Date.now() - start,
      });

      return result;
    } catch (err) {
      await log({
        agent_name: this.name,
        action: 'run',
        input: { message },
        output: null,
        tokens_used: 0,
        duration_ms: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  // ── Direct action logger ─────────────────────────────────────────────────
  // Use this to log individual tool executions without invoking Claude.
  // Useful when an agent executes a deterministic step (e.g., "stored 3 signals")
  // and wants an audit trail without burning tokens.

  protected async logAction(
    action: string,
    input: Record<string, unknown>,
    output: Record<string, unknown> | null,
    durationMs: number,
    error?: string
  ): Promise<void> {
    await log({
      agent_name: this.name,
      action,
      input,
      output,
      duration_ms: durationMs,
      error: error ?? null,
    });
  }
}
