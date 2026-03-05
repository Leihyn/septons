// ============================================================================
// Tenant Store
//
// In-memory tenant store backed by the `tenants` Supabase table at startup.
// API key lookup is O(1) via a Map.
//
// Tenants control:
//   - Which platforms Market Scout watches
//   - Which protocol adapter the Autonomous Trader uses
//   - Which reputation provider Portfolio Manager / Intelligence Advisor use
//   - Per-tenant risk limit overrides
//   - Optional webhook URL for real-time signal delivery
// ============================================================================

import { db } from '../lib/supabase';
import type { RiskLimits } from './defaults';
import type { AdapterName } from '../adapters/protocol/registry';

export interface TenantConfig {
  id: string;
  name: string;
  apiKey: string;
  tier: 'free' | 'starter' | 'pro';
  scoutPlatforms: string[];
  traderAdapter: AdapterName | null;
  webhookUrl?: string;
  riskLimits: Partial<RiskLimits>;
  isActive: boolean;
}

// In-memory maps for O(1) lookups
const tenantByKey = new Map<string, TenantConfig>();
const tenantById  = new Map<string, TenantConfig>();

// ── Load from DB ─────────────────────────────────────────────────────────────

export async function loadTenants(): Promise<void> {
  const { data, error } = await db
    .from('tenants')
    .select('*')
    .eq('is_active', true);

  if (error) {
    console.warn('[Tenants] Failed to load from DB — using env-based default only:', error.message);
  }

  // Always register the default dev tenant from env (works without DB)
  const defaultKey = process.env.DEFAULT_API_KEY ?? 'dev-key-change-me';
  const defaultTenant: TenantConfig = {
    id:             'default',
    name:           'Default Dev Tenant',
    apiKey:         defaultKey,
    tier:           'pro',
    scoutPlatforms: ['polymarket', 'kalshi', 'azuro', 'sxbet', 'limitless'],
    traderAdapter:  'pancakeswap',
    riskLimits:     {},
    isActive:       true,
  };
  registerTenant(defaultTenant);

  for (const row of data ?? []) {
    const tenant: TenantConfig = {
      id:                 row.id,
      name:               row.name,
      apiKey:             row.api_key,
      tier:               row.tier,
      scoutPlatforms:     row.scout_platforms ?? ['polymarket', 'kalshi', 'azuro', 'sxbet', 'limitless'],
      traderAdapter: row.trader_adapter ?? 'pancakeswap',
      webhookUrl:    row.webhook_url ?? undefined,
      riskLimits:         (row.risk_limits as Partial<RiskLimits>) ?? {},
      isActive:           row.is_active,
    };
    registerTenant(tenant);
  }

  console.log(`[Tenants] Loaded ${tenantByKey.size} tenant(s)`);
}

function registerTenant(tenant: TenantConfig): void {
  tenantByKey.set(tenant.apiKey, tenant);
  tenantById.set(tenant.id, tenant);
}

// ── Lookups ───────────────────────────────────────────────────────────────────

export function getTenantByKey(apiKey: string): TenantConfig | undefined {
  return tenantByKey.get(apiKey);
}

export function getTenantById(id: string): TenantConfig | undefined {
  return tenantById.get(id);
}

export function getAllTenants(): TenantConfig[] {
  return Array.from(tenantById.values());
}

// ── Webhook delivery ──────────────────────────────────────────────────────────

export async function deliverWebhooks(payload: unknown): Promise<void> {
  const tenants = getAllTenants().filter(t => t.webhookUrl && t.isActive);
  if (!tenants.length) return;

  await Promise.allSettled(
    tenants.map(t => deliverWebhook(t.webhookUrl!, payload))
  );
}

async function deliverWebhook(url: string, payload: unknown): Promise<void> {
  try {
    const res = await fetch(url, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
      signal:  AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      // Retry once on server error
      await fetch(url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
        signal:  AbortSignal.timeout(5000),
      });
    }
  } catch (err) {
    console.warn(`[Tenants] Webhook delivery failed for ${url}:`, err);
  }
}

// ── Usage tracking ────────────────────────────────────────────────────────────

export async function trackUsage(tenantId: string, endpoint: string, tokensUsed = 0): Promise<void> {
  await db
    .from('tenant_usage')
    .insert({ tenant_id: tenantId, endpoint, tokens_used: tokensUsed })
    .then(({ error }) => {
      if (error) console.warn('[Tenants] Failed to track usage:', error.message);
    });
}
