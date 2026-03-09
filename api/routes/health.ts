import type { Context } from 'hono';
import { orchestrator } from '../../core/orchestrator';

export async function healthHandler(c: Context): Promise<Response> {
  return c.json({
    ok:       true,
    uptime:   Math.round(process.uptime()),
    agents:   orchestrator.getStatuses(),
    adapter: process.env.TRADER_ADAPTER ?? 'polymarket',
    mode:     process.env.SIMULATION_MODE !== 'false' ? 'testnet' : 'live',
    ts:       new Date().toISOString(),
  });
}
