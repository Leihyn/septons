// ============================================================================
// Agents Routes
//
// GET  /agents/status          — all cron job statuses
// GET  /agents/logs            — recent agent_logs (auth required)
// POST /agents/:name/trigger   — manually trigger an agent run
// ============================================================================

import type { Context } from 'hono';
import { orchestrator } from '../../core/orchestrator';
import { db } from '../../lib/supabase';

// ── Agent registry (populated by index.ts at startup) ────────────────────────
type AgentFn = () => Promise<void>;
const agentFns = new Map<string, AgentFn>();

export function registerAgent(name: string, fn: AgentFn): void {
  agentFns.set(name, fn);
}

export function getRegisteredAgents(): string[] {
  return Array.from(agentFns.keys());
}

export async function agentStatus(c: Context): Promise<Response> {
  return c.json({
    statuses: orchestrator.getStatuses(),
    uptime:   Math.round(process.uptime()),
  });
}

export async function agentTrigger(c: Context): Promise<Response> {
  const name = c.req.param('name');
  const fn = agentFns.get(name);
  if (!fn) {
    return c.json({ error: `Unknown agent: ${name}`, available: getRegisteredAgents() }, 404);
  }

  const statuses = orchestrator.getStatuses();
  if (statuses[name] === 'running') {
    return c.json({ error: `Agent "${name}" is already running` }, 409);
  }

  // Fire and forget — respond immediately, agent runs in background
  orchestrator.trigger(name, fn).catch(() => {});

  return c.json({ ok: true, agent: name, message: `Triggered "${name}"` });
}

export async function agentLogs(c: Context): Promise<Response> {
  const limit  = Math.min(100, parseInt(c.req.query('limit') ?? '50'));
  const agent  = c.req.query('agent');

  let query = db
    .from('agent_logs')
    .select('id, agent_name, action, tokens_used, duration_ms, error, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (agent) query = query.eq('agent_name', agent);

  const { data, error } = await query;
  if (error) return c.json({ error: error.message }, 500);

  return c.json({ logs: data ?? [] });
}
