// ============================================================================
// Auth Middleware
//
// Resolves API key → tenant. Attaches tenant to context.
// Tier enforcement:
//   free    — read-only /signals (no key required)
//   starter — POST /ask
//   pro     — /agents/*, WebSocket
// ============================================================================

import type { Context, Next } from 'hono';
import { getTenantByKey, type TenantConfig } from '../../config/tenants';

declare module 'hono' {
  interface ContextVariableMap {
    tenant: TenantConfig;
  }
}

function resolveApiKey(c: Context): TenantConfig | null {
  const apiKey = c.req.header('X-API-Key');
  if (!apiKey) return null;
  const tenant = getTenantByKey(apiKey);
  return tenant?.isActive ? tenant : null;
}

/** Requires a valid API key of any tier. */
export async function requireAuth(c: Context, next: Next): Promise<Response | void> {
  const tenant = resolveApiKey(c);
  if (!tenant) {
    return c.json({ error: 'Valid X-API-Key header required' }, 401);
  }
  c.set('tenant', tenant);
  return next();
}

/** Requires starter tier or above. */
export async function requireStarter(c: Context, next: Next): Promise<Response | void> {
  const tenant = resolveApiKey(c);
  if (!tenant) return c.json({ error: 'Valid X-API-Key header required' }, 401);
  if (tenant.tier === 'free') return c.json({ error: 'Starter tier or above required' }, 403);
  c.set('tenant', tenant);
  return next();
}

/** Requires pro tier. */
export async function requirePro(c: Context, next: Next): Promise<Response | void> {
  const tenant = resolveApiKey(c);
  if (!tenant) return c.json({ error: 'Valid X-API-Key header required' }, 401);
  if (tenant.tier !== 'pro') return c.json({ error: 'Pro tier required' }, 403);
  c.set('tenant', tenant);
  return next();
}

/** Optional auth — resolves tenant if key is present, continues without if not. */
export async function optionalAuth(c: Context, next: Next): Promise<Response | void> {
  const tenant = resolveApiKey(c);
  if (tenant) c.set('tenant', tenant);
  return next();
}
