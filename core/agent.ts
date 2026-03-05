import { runAgentLoop, type AgentLoopResult } from '../lib/claude';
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

// ---------------------------------------------------------------------------
// Base Agent
//
// Every concrete agent (MarketScout, AutonomousTrader, etc.) extends this.
// Subclasses define:
//   - name          unique identifier, written to agent_logs
//   - systemPrompt  Claude's persona + task instructions
//   - tools         array of Tool (definition + executor)
//
// The protected `run()` method handles the full Claude agentic loop and
// automatically logs timing, token usage, and errors to agent_logs.
// ---------------------------------------------------------------------------
export abstract class Agent {
  abstract readonly name: string;
  abstract readonly systemPrompt: string;
  abstract readonly tools: Tool[];

  // ── Core runner ───────────────────────────────────────────────────────────

  protected async run(
    message: string,
    options: { maxIterations?: number; maxTokens?: number } = {}
  ): Promise<AgentLoopResult> {
    const start = Date.now();

    try {
      const result = await runAgentLoop({
        system: this.systemPrompt,
        messages: [{ role: 'user', content: message }],
        tools: this.tools.map(t => toOpenAITool(t.definition)),
        executeTool: (name, input) => {
          const tool = this.tools.find(t => t.definition.name === name);
          if (!tool) throw new Error(`Agent "${this.name}" has no tool named "${name}"`);
          return tool.execute(input);
        },
        ...options,
      });

      await log({
        agent_name: this.name,
        action: 'run',
        input: { message },
        // Truncate output to avoid bloating the logs table for large responses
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
