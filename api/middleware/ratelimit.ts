// ============================================================================
// Rate Limit Middleware
//
// Token bucket per tenant. Limits:
//   free    —   60 req/hr
//   starter —  600 req/hr
//   pro     — unlimited
//
// Tracked in memory; usage logged to tenant_usage for billing reports.
// ============================================================================

import type { Context, Next } from 'hono';
import { trackUsage } from '../../config/tenants';

const LIMITS: Record<string, number> = {
  free:    60,
  starter: 600,
  pro:     Infinity,
};

interface Bucket {
  tokens:    number;
  lastReset: number; // epoch ms of last hourly reset
}

const buckets = new Map<string, Bucket>();

function getBucket(tenantId: string, tier: string): Bucket {
  const now    = Date.now();
  const bucket = buckets.get(tenantId);

  if (!bucket) {
    const newBucket = { tokens: LIMITS[tier] ?? 60, lastReset: now };
    buckets.set(tenantId, newBucket);
    return newBucket;
  }

  // Reset every hour
  if (now - bucket.lastReset > 60 * 60 * 1000) {
    bucket.tokens    = LIMITS[tier] ?? 60;
    bucket.lastReset = now;
  }

  return bucket;
}

export async function rateLimit(c: Context, next: Next): Promise<Response | void> {
  const tenant = c.get('tenant');

  // No tenant = public route (signal reads) — allow through
  if (!tenant) return next();

  if (tenant.tier === 'pro') {
    void trackUsage(tenant.id, c.req.path);
    return next();
  }

  const bucket = getBucket(tenant.id, tenant.tier);

  if (bucket.tokens <= 0) {
    const resetInMs = 60 * 60 * 1000 - (Date.now() - bucket.lastReset);
    return c.json(
      { error: 'Rate limit exceeded', retry_after_ms: resetInMs },
      429
    );
  }

  bucket.tokens--;
  void trackUsage(tenant.id, c.req.path);
  return next();
}
