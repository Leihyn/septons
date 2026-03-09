-- ============================================================================
-- Septons Database Schema
--
-- Run this against Septons' own Supabase instance.
-- TruthBounty uses its own separate Supabase project.
-- ============================================================================

-- agent_signals: Market Scout outputs
CREATE TABLE IF NOT EXISTS agent_signals (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform      text NOT NULL,
  market_id     text NOT NULL,
  market_title  text,
  direction     text NOT NULL,
  outcome       text,
  current_price numeric(6,4),
  target_price  numeric(6,4),
  confidence    numeric(4,3) NOT NULL,
  reasoning     text,
  headlines     jsonb DEFAULT '[]',
  status            text NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','acted','resolved')),
  onchain_tx_hash   text,
  signal_registry_id text,
  expires_at    timestamptz,
  tenant_id     text,
  created_at    timestamptz DEFAULT now(),
  UNIQUE(platform, market_id)
);

-- agent_positions: Autonomous Trader open/resolved positions
CREATE TABLE IF NOT EXISTS agent_positions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_wallet     text NOT NULL,
  platform         text NOT NULL,
  market_id        text NOT NULL,
  market_title     text,
  direction        text NOT NULL,
  amount           numeric NOT NULL,
  currency         text NOT NULL DEFAULT 'USDC',
  odds_at_entry    numeric,
  potential_payout numeric,
  tx_hash          text,
  onchain_tx_hash  text,
  status           text NOT NULL DEFAULT 'open' CHECK (status IN ('open','won','lost','claimed','cancelled')),
  pnl              numeric,
  is_simulation    boolean NOT NULL DEFAULT true,
  resolved_at      timestamptz,
  claimed_at       timestamptz,
  tenant_id        text,
  created_at       timestamptz DEFAULT now()
);

-- agent_allocations: Portfolio Manager recommendations
CREATE TABLE IF NOT EXISTS agent_allocations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_address    text NOT NULL,
  trader_address  text NOT NULL,
  platform        text,
  allocation_pct  integer NOT NULL CHECK (allocation_pct BETWEEN 0 AND 40),
  max_bet_amount  text,
  reasoning       text,
  is_active       boolean NOT NULL DEFAULT true,
  tenant_id       text,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now(),
  UNIQUE(user_address, trader_address)
);

-- agent_logs: Full audit trail
CREATE TABLE IF NOT EXISTS agent_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name  text NOT NULL,
  action      text NOT NULL,
  input       jsonb,
  output      jsonb,
  tokens_used integer DEFAULT 0,
  duration_ms integer,
  error       text,
  tenant_id   text,
  created_at  timestamptz DEFAULT now()
);

-- tenants: Multi-tenant API key management
CREATE TABLE IF NOT EXISTS tenants (
  id                  text PRIMARY KEY,
  name                text NOT NULL,
  api_key             text UNIQUE NOT NULL,
  tier                text NOT NULL DEFAULT 'free' CHECK (tier IN ('free','starter','pro')),
  scout_platforms text[] DEFAULT ARRAY['polymarket','manifold','metaculus'],
  trader_adapter  text DEFAULT 'pancakeswap',
  webhook_url     text,
  risk_limits     jsonb DEFAULT '{}',
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz DEFAULT now()
);

-- tenant_usage: Per-tenant usage tracking
CREATE TABLE IF NOT EXISTS tenant_usage (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   text NOT NULL REFERENCES tenants(id),
  endpoint    text NOT NULL,
  tokens_used integer DEFAULT 0,
  created_at  timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_signals_status   ON agent_signals(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_signals_tenant   ON agent_signals(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_positions_wallet ON agent_positions(agent_wallet, status);
CREATE INDEX IF NOT EXISTS idx_allocations_user ON agent_allocations(user_address, is_active);
CREATE INDEX IF NOT EXISTS idx_logs_agent       ON agent_logs(agent_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_usage_tenant     ON tenant_usage(tenant_id, created_at DESC);

-- Seed default dev tenant (change api_key before production)
INSERT INTO tenants (id, name, api_key, tier)
VALUES ('default', 'Default Dev Tenant', 'dev-key-change-me', 'pro')
ON CONFLICT (id) DO NOTHING;
