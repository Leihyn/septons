// ============================================================================
// Ask Route
//
// POST /ask  — Intelligence Advisor query
//
// Body: { address: string, message: string }
// Requires: Starter tier or above (X-API-Key header)
// ============================================================================

import type { Context } from 'hono';
import type { IntelligenceAdvisor } from '../../agents/intelligence-advisor';

// The advisor instance is set at startup by index.ts
let advisorInstance: IntelligenceAdvisor | null = null;

export function setAdvisor(advisor: IntelligenceAdvisor): void {
  advisorInstance = advisor;
}

export async function askHandler(c: Context): Promise<Response> {
  if (!advisorInstance) {
    return c.json({ error: 'Intelligence Advisor not initialised' }, 503);
  }

  let body: { address?: string; message?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const { address, message } = body;
  if (!address || typeof address !== 'string') {
    return c.json({ error: 'address is required' }, 400);
  }
  if (!message || typeof message !== 'string') {
    return c.json({ error: 'message is required' }, 400);
  }

  try {
    const response = await advisorInstance.ask(address, message);
    return c.json({ response, address });
  } catch (err) {
    console.error('[API] /ask error:', err);
    return c.json({ error: 'Advisor request failed' }, 500);
  }
}
