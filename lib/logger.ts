import { db } from './supabase';

export interface LogEntry {
  agent_name: string;
  action: string;
  input?: Record<string, unknown> | null;
  output?: Record<string, unknown> | null;
  tokens_used?: number | null;
  duration_ms?: number | null;
  error?: string | null;
}

/**
 * Write an entry to agent_logs. Never throws — a logging failure must not
 * crash the agent that called it.
 */
export async function log(entry: LogEntry): Promise<void> {
  try {
    const { error } = await db.from('agent_logs').insert(entry);
    if (error) {
      console.error('[logger] Supabase insert error:', error.message);
    }
  } catch (err) {
    console.error('[logger] Unexpected error writing log:', err);
  }
}

/**
 * Convenience wrapper: times an async function and logs the result.
 * Returns the function's return value unchanged.
 */
export async function timed<T>(
  agentName: string,
  action: string,
  input: Record<string, unknown>,
  fn: () => Promise<T>
): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    await log({
      agent_name: agentName,
      action,
      input,
      output: { result: JSON.parse(JSON.stringify(result)) },
      duration_ms: Date.now() - start,
    });
    return result;
  } catch (err) {
    await log({
      agent_name: agentName,
      action,
      input,
      output: null,
      duration_ms: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}
