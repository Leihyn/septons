// ============================================================================
// Agents Routes
//
// GET /agents/status  — all cron job statuses
// GET /agents/logs    — recent agent_logs (auth required)
// ============================================================================

import type { Context } from 'hono';
import { orchestrator } from '../../core/orchestrator';
import { db } from '../../lib/supabase';

export async function agentStatus(c: Context): Promise<Response> {
  return c.json({
    statuses: orchestrator.getStatuses(),
    uptime:   Math.round(process.uptime()),
  });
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
